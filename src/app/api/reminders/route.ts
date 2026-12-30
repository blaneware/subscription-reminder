import { createHash, randomUUID } from "node:crypto";
import { sql } from "../../../lib/db";
import { appTokenOk } from "../../../lib/appToken";
import { cleanEmail, cleanText, clientKey, json, options } from "../../../lib/http";
import { mailReady, sendMail } from "../../../lib/mail";
import { confirmationText, confirmUrl, oneClickUnsubscribeUrl, unsubscribeUrl } from "../../../lib/reminderCopy";

export function OPTIONS(request: Request) {
  return options(request);
}

function chargeDateOk(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(time)) return false;
  const day = 86_400_000;
  return time >= Date.now() - 2 * day && time <= Date.now() + 800 * day;
}

export async function POST(request: Request) {
  if (!(await appTokenOk(request))) return json({ error: "Not allowed." }, 403, request);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const email = cleanEmail(body?.email);
  const serviceName = cleanText(body?.serviceName);
  const chargeDate = typeof body?.chargeDate === "string" ? body.chargeDate : "";
  const reminderKind = body?.reminderKind === "bonus" ? "bonus" : "charge";
  if (!email || !serviceName || !chargeDateOk(chargeDate)) {
    return json({ error: "Enter an email, a service name, and a charge date." }, 400, request);
  }

  const client = createHash("sha256").update(clientKey(request)).digest("hex");
  const recentEmail = await sql<{ n: string }>(
    "select count(*)::text as n from reminder_optins where email = $1 and created_at > now() - interval '1 day'",
    [email],
  );
  const recentClient = await sql<{ n: string }>(
    "select count(*)::text as n from reminder_optins where client_key = $1 and created_at > now() - interval '1 day'",
    [client],
  );
  const recentAll = await sql<{ n: string }>(
    "select count(*)::text as n from reminder_optins where created_at > now() - interval '1 day'",
  );
  if (Number(recentEmail[0]?.n ?? 0) >= 3 || Number(recentClient[0]?.n ?? 0) >= 8 || Number(recentAll[0]?.n ?? 0) >= 40) {
    return json({ error: "That email already has several reminders saved today." }, 429, request);
  }

  const pending = await sql<{ id: string }>(
    `select id from reminder_optins
     where email = $1 and service_name = $2 and charge_date = $3
       and confirmed_at is null and unsubscribed_at is null
       and created_at > now() - interval '1 day'
     limit 1`,
    [email, serviceName, chargeDate],
  );
  if (pending[0]) {
    return json({
      ok: true,
      sending: mailReady(),
      message: "Check your email and confirm the reminder. Nothing is sent until you confirm.",
    }, 200, request);
  }

  const confirmToken = randomUUID();
  const unsubscribeToken = randomUUID();
  await sql(
    `insert into reminder_optins
      (id, email, service_name, charge_date, unsubscribe_token, confirm_token, reminder_kind, client_key)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [randomUUID(), email, serviceName, chargeDate, unsubscribeToken, confirmToken, reminderKind, client],
  );

  if (!mailReady()) {
    return json({
      ok: true,
      sending: false,
      message: "Saved. Confirming email is not connected yet, so reminders are not sending.",
    }, 200, request);
  }

  try {
    await sendMail({
      to: email,
      subject: `Confirm your ${serviceName} reminder`,
      text: confirmationText(serviceName, chargeDate, confirmUrl(confirmToken), unsubscribeUrl(unsubscribeToken), reminderKind),
      unsubscribeUrl: oneClickUnsubscribeUrl(unsubscribeToken),
    });
  } catch {
    return json({
      ok: true,
      sending: false,
      message: "Saved, but the confirmation email could not be sent. Try again later.",
    }, 200, request);
  }

  return json({
    ok: true,
    sending: true,
    message: "Check your email and confirm the reminder. Nothing is sent until you confirm.",
  }, 200, request);
}
