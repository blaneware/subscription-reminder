import { createHash, randomUUID } from "node:crypto";
import { appTokenOk } from "../../../lib/appToken";
import { sql } from "../../../lib/db";
import { cleanEmail, cleanText, clientKey, json, options } from "../../../lib/http";

export function OPTIONS(request: Request) {
  return options(request);
}

export async function POST(request: Request) {
  if (!(await appTokenOk(request))) return json({ error: "Not allowed." }, 403, request);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const email = body?.email ? cleanEmail(body.email) : null;
  if (body?.email && !email) return json({ error: "That email does not look right." }, 400, request);
  const badge = cleanText(body?.badgeLevel, 40) ?? "Getting started";
  const invites = Math.max(0, Math.min(1000, Number(body?.inviteCount) || 0));
  const client = createHash("sha256").update(clientKey(request)).digest("hex");
  const recent = await sql<{ n: string }>(
    "select count(*)::text as n from perk_waitlist where client_key = $1 and created_at > now() - interval '1 day'",
    [client],
  );
  if (Number(recent[0]?.n ?? 0) >= 5) {
    return json({ error: "That waitlist signup was already saved." }, 429, request);
  }
  await sql(
    "insert into perk_waitlist (id, email, badge_level, invite_count, client_key) values ($1, $2, $3, $4, $5)",
    [randomUUID(), email, badge, invites, client],
  );
  return json({ ok: true, message: "You're on the perk waitlist. No prizes are promised yet." }, 200, request);
}
