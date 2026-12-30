import { json, options } from "../../../../lib/http";
import { gmailReady, plaidReady } from "../../../../lib/scanGates";

export function OPTIONS(request: Request) {
  return options(request);
}

export async function GET(request: Request) {
  return json({ plaid: plaidReady(), gmail: gmailReady() }, 200, request);
}
