import { appTokenOk } from "../../../../../lib/appToken";
import { json, options } from "../../../../../lib/http";
import { createLinkToken } from "../../../../../lib/plaidScan";
import { plaidReady } from "../../../../../lib/scanGates";
import { scanAllowed, scanClient } from "../../../../../lib/scanLimit";

export function OPTIONS(request: Request) {
  return options(request);
}

export async function POST(request: Request) {
  if (!plaidReady()) return json({ error: "Coming soon" }, 503, request);
  if (!(await appTokenOk(request))) return json({ error: "Not allowed." }, 403, request);
  if (!(await scanAllowed(`plaid:${scanClient(request)}`))) return json({ error: "Try again in a few minutes." }, 429, request);
  try {
    return json({ linkToken: await createLinkToken() }, 200, request);
  } catch {
    return json({ error: "Bank scan could not start." }, 502, request);
  }
}
