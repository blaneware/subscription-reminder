import { randomUUID } from "node:crypto";
import { sql } from "../../../../lib/db";
import { appTokenOk } from "../../../../lib/appToken";
import { cleanText, json, options } from "../../../../lib/http";
import { isPushKey, pushEndpointIsSafe } from "../../../../lib/pushEndpoint";
import { scanAllowed, scanClient } from "../../../../lib/scanLimit";

export function OPTIONS(request: Request) {
  return options(request);
}

export async function POST(request: Request) {
  if (!(await appTokenOk(request))) return json({ error: "Not allowed." }, 403, request);
  if (!(await scanAllowed(`push-sub:${scanClient(request)}`, 12))) {
    return json({ error: "Try again in a few minutes." }, 429, request);
  }
  const body = (await request.json().catch(() => null)) as {
    subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
    items?: { serviceName?: string; chargeDate?: string; amountLabel?: string; reminderKind?: string }[];
  } | null;
  const endpoint = body?.subscription?.endpoint ?? "";
  const p256dh = body?.subscription?.keys?.p256dh ?? "";
  const auth = body?.subscription?.keys?.auth ?? "";
  if (!isPushKey(p256dh) || !isPushKey(auth) || !(await pushEndpointIsSafe(endpoint))) {
    return json({ error: "Missing push subscription." }, 400, request);
  }
  const items = (body?.items ?? []).slice(0, 40);
  const id = randomUUID();
  await sql(
    `insert into push_subscriptions (id, endpoint, p256dh, auth)
     values ($1, $2, $3, $4)
     on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth
     returning id`,
    [id, endpoint, p256dh, auth],
  );
  const saved = await sql<{ id: string }>("select id from push_subscriptions where endpoint = $1", [endpoint]);
  const subscriptionId = saved[0]?.id;
  if (!subscriptionId) return json({ error: "Could not save reminders." }, 500, request);
  await sql("delete from push_reminders where subscription_id = $1", [subscriptionId]);
  for (const item of items) {
    const name = cleanText(item.serviceName);
    const date = item.chargeDate ?? "";
    const amount = cleanText(item.amountLabel, 40) ?? "";
    const reminderKind = item.reminderKind === "bonus" ? "bonus" : "charge";
    if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    await sql(
      `insert into push_reminders (id, subscription_id, service_name, charge_date, amount_label, reminder_kind)
       values ($1, $2, $3, $4, $5, $6)`,
      [randomUUID(), subscriptionId, name, date, amount, reminderKind],
    );
  }
  return json({ ok: true }, 200, request);
}
