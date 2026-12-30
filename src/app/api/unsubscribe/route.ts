import { sql } from "../../../lib/db";
import { corsHeaders, json, options } from "../../../lib/http";

export function OPTIONS() {
  return options();
}

async function unsubscribe(token: string) {
  if (!token) return json({ error: "Missing unsubscribe link." }, 400);
  await sql(
    `update reminder_optins
     set unsubscribed_at = now()
     where unsubscribe_token = $1 and unsubscribed_at is null`,
    [token],
  );
  return json({ ok: true, message: "You're unsubscribed. No more reminder emails." });
}

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const result = await unsubscribe(token.trim());
  if (result.status !== 200) return result;
  return new Response("You're unsubscribed. No more Subscription Reminder emails.", {
    status: 200,
    headers: { ...corsHeaders(), "content-type": "text/plain; charset=utf-8" },
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: string } | null;
  const query = new URL(request.url).searchParams.get("token") ?? "";
  return unsubscribe((body?.token || query).trim());
}
