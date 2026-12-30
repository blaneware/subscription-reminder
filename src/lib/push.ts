import { generateVAPIDKeys } from "web-push";
import { sql } from "./db";

export async function getVapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const existing = await sql<{ public_key: string; private_key: string }>(
    "select public_key, private_key from push_keys where id = 'default'",
  );
  if (existing[0]) return { publicKey: existing[0].public_key, privateKey: existing[0].private_key };
  const keys = generateVAPIDKeys();
  await sql(
    "insert into push_keys (id, public_key, private_key) values ('default', $1, $2) on conflict (id) do nothing",
    [keys.publicKey, keys.privateKey],
  );
  const again = await sql<{ public_key: string; private_key: string }>(
    "select public_key, private_key from push_keys where id = 'default'",
  );
  return { publicKey: again[0].public_key, privateKey: again[0].private_key };
}
