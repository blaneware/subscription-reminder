import { json, options } from "../../../../lib/http";
import { gmailReady, plaidReady } from "../../../../lib/scanGates";

export function OPTIONS() {
  return options();
}

export async function GET() {
  return json({ plaid: plaidReady(), gmail: gmailReady() });
}
