import { json, options } from "../../../../lib/http";
import { getVapidKeys } from "../../../../lib/push";

export function OPTIONS() {
  return options();
}

export async function GET() {
  const keys = await getVapidKeys();
  return json({ publicKey: keys.publicKey });
}
