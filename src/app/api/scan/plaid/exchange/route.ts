import { json, options } from "../../../../../lib/http";
import { scanPublicToken } from "../../../../../lib/plaidScan";
import { plaidReady } from "../../../../../lib/scanGates";
import { scanAllowed, scanClient } from "../../../../../lib/scanLimit";

export function OPTIONS() {
  return options();
}

export async function POST(request: Request) {
  if (!plaidReady()) return json({ error: "Coming soon" }, 503);
  if (!scanAllowed(`plaid:${scanClient(request)}`)) return json({ error: "Try again in a few minutes." }, 429);
  const body = (await request.json().catch(() => null)) as { publicToken?: string } | null;
  const publicToken = body?.publicToken?.trim() ?? "";
  if (!publicToken || publicToken.length > 500) return json({ error: "Missing bank link." }, 400);
  try {
    return json({ finds: await scanPublicToken(publicToken) });
  } catch {
    return json({ error: "Could not read recurring charges." }, 502);
  }
}
