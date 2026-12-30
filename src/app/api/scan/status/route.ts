import { json, options } from "../../../../lib/http";
import { gmailReady, plaidEnv, plaidReady } from "../../../../lib/scanGates";

export function OPTIONS(request: Request) {
  return options(request);
}

export async function GET(request: Request) {
  const plaid = plaidReady();
  return json({ plaid, gmail: gmailReady(), plaidMode: plaid ? plaidEnv() : null }, 200, request);
}
