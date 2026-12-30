import { json, options } from "../../../../../lib/http";
import { createLinkToken } from "../../../../../lib/plaidScan";
import { plaidReady } from "../../../../../lib/scanGates";
import { scanAllowed, scanClient } from "../../../../../lib/scanLimit";

export function OPTIONS() {
  return options();
}

export async function POST(request: Request) {
  if (!plaidReady()) return json({ error: "Coming soon" }, 503);
  if (!scanAllowed(`plaid:${scanClient(request)}`)) return json({ error: "Try again in a few minutes." }, 429);
  try {
    return json({ linkToken: await createLinkToken() });
  } catch {
    return json({ error: "Bank scan could not start." }, 502);
  }
}
