import { sql } from "../../../../lib/db";
import { json, options, originAllowed } from "../../../../lib/http";

export function OPTIONS(request: Request) {
  return options(request);
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return json({ error: "Not allowed." }, 403, request);
  const body = (await request.json().catch(() => null)) as { token?: string } | null;
  const token = body?.token?.trim() ?? "";
  if (!token) return json({ error: "Missing confirmation link." }, 400, request);
  const rows = await sql<{ id: string; confirmed_at: string | null; unsubscribed_at: string | null }>(
    "select id, confirmed_at::text, unsubscribed_at::text from reminder_optins where confirm_token = $1",
    [token],
  );
  const row = rows[0];
  if (!row || row.unsubscribed_at) return json({ error: "That confirmation link is not valid." }, 400, request);
  if (!row.confirmed_at) {
    await sql("update reminder_optins set confirmed_at = now() where id = $1", [row.id]);
  }
  return json({ ok: true, message: "Reminder confirmed. We'll email you 3 days and 1 day before the charge." }, 200, request);
}
