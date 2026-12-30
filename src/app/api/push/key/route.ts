import { json, options } from "../../../../lib/http";
import { getVapidKeys } from "../../../../lib/push";

export function OPTIONS(request: Request) {
  return options(request);
}

export async function GET(request: Request) {
  const keys = await getVapidKeys();
  return json({ publicKey: keys.publicKey }, 200, request);
}
