import { randomUUID } from "node:crypto";
import { sql } from "../../../lib/db";
import { cleanEmail, cleanText, json, options } from "../../../lib/http";

export function OPTIONS() {
  return options();
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const email = body?.email ? cleanEmail(body.email) : null;
  if (body?.email && !email) return json({ error: "That email does not look right." }, 400);
  const badge = cleanText(body?.badgeLevel, 40) ?? "Getting started";
  const invites = Math.max(0, Math.min(1000, Number(body?.inviteCount) || 0));
  await sql(
    "insert into perk_waitlist (id, email, badge_level, invite_count) values ($1, $2, $3, $4)",
    [randomUUID(), email, badge, invites],
  );
  return json({ ok: true, message: "You're on the perk waitlist. No prizes are promised yet." });
}
