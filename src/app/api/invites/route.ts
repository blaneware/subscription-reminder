import { appTokenOk } from "../../../lib/appToken";
import { sql } from "../../../lib/db";
import { json, options } from "../../../lib/http";

export function OPTIONS(request: Request) {
  return options(request);
}

function cleanCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return /^[A-Z0-9]{6,16}$/.test(code) ? code : null;
}

export async function GET(request: Request) {
  if (!(await appTokenOk(request))) return json({ error: "Not allowed." }, 403, request);
  const code = cleanCode(new URL(request.url).searchParams.get("code"));
  if (!code) return json({ error: "Missing invite code." }, 400, request);
  await sql("insert into invite_codes (code) values ($1) on conflict (code) do nothing", [code]);
  const rows = await sql<{ help_count: number }>("select help_count from invite_codes where code = $1", [code]);
  return json({ helpCount: rows[0]?.help_count ?? 0 }, 200, request);
}

export async function POST(request: Request) {
  if (!(await appTokenOk(request))) return json({ error: "Not allowed." }, 403, request);
  const body = (await request.json().catch(() => null)) as { code?: string; visitorId?: string } | null;
  const code = cleanCode(body?.code);
  const visitorId = typeof body?.visitorId === "string" ? body.visitorId.trim().slice(0, 40) : "";
  if (!code || visitorId.length < 6) return json({ error: "Missing invite." }, 400, request);
  await sql("insert into invite_codes (code) values ($1) on conflict (code) do nothing", [code]);
  const inserted = await sql<{ visitor_id: string }>(
    `insert into invite_visits (code, visitor_id) values ($1, $2)
     on conflict do nothing
     returning visitor_id`,
    [code, visitorId],
  );
  if (inserted.length > 0) {
    await sql("update invite_codes set help_count = help_count + 1 where code = $1", [code]);
  }
  const rows = await sql<{ help_count: number }>("select help_count from invite_codes where code = $1", [code]);
  return json({ ok: true, helpCount: rows[0]?.help_count ?? 0 }, 200, request);
}
