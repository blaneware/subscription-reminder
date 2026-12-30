import { appTokenOk } from "../../../../../lib/appToken";
import { json, options } from "../../../../../lib/http";
import { scanPublicToken } from "../../../../../lib/plaidScan";
import { plaidReady } from "../../../../../lib/scanGates";
import { scanAllowed, scanClient } from "../../../../../lib/scanLimit";

export function OPTIONS(request: Request) {
  return options(request);
}

export async function POST(request: Request) {
  if (!plaidReady()) return json({ error: "Coming soon" }, 503, request);
  if (!(await appTokenOk(request))) return json({ error: "Not allowed." }, 403, request);
  if (!(await scanAllowed(`plaid:${scanClient(request)}`))) return json({ error: "Try again in a few minutes." }, 429, request);
  const body = (await request.json().catch(() => null)) as { publicToken?: string } | null;
  const publicToken = body?.publicToken?.trim() ?? "";
  if (!publicToken || publicToken.length > 500) return json({ error: "Missing bank link." }, 400, request);
  try {
    const result = await scanPublicToken(publicToken);
    return json({ finds: result.finds, disconnected: result.disconnected }, 200, request);
  } catch {
    return json({ error: "Could not read recurring charges." }, 502, request);
  }
}
