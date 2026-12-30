import { createHash } from "node:crypto";
import { sql } from "./db";
import { clientKey } from "./http";

export async function scanAllowed(key: string, limit = 8, windowMs = 10 * 60 * 1000): Promise<boolean> {
  const hitKey = createHash("sha256").update(key).digest("hex");
  const since = new Date(Date.now() - windowMs).toISOString();
  const rows = await sql<{ n: string }>(
    "select count(*)::text as n from scan_hits where hit_key = $1 and created_at > $2::timestamptz",
    [hitKey, since],
  );
  if (Number(rows[0]?.n ?? 0) >= limit) return false;
  await sql("insert into scan_hits (hit_key) values ($1)", [hitKey]);
  await sql("delete from scan_hits where created_at < now() - interval '1 day'");
  return true;
}

export function scanClient(request: Request): string {
  return clientKey(request);
}

export function scanId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
