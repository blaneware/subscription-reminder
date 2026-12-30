import { appTokenOk } from "../../../../lib/appToken";
import { json, options } from "../../../../lib/http";
import { sql } from "../../../../lib/db";
import { dispatchDue } from "../../../../lib/pushDispatch";
import { isPushKey, pushEndpointIsSafe } from "../../../../lib/pushEndpoint";
import { scanAllowed } from "../../../../lib/scanLimit";

export function OPTIONS(request: Request) {
  return options(request);
}

export async function POST(request: Request) {
  if (!(await appTokenOk(request))) return json({ error: "Not allowed." }, 403, request);
  const body = (await request.json().catch(() => null)) as {
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
  } | null;
  const endpoint = body?.endpoint ?? "";
  const p256dh = body?.keys?.p256dh ?? "";
  const auth = body?.keys?.auth ?? "";
  if (!isPushKey(p256dh) || !isPushKey(auth) || !(await pushEndpointIsSafe(endpoint))) {
    return json({ error: "Missing subscription." }, 400, request);
  }
  const known = await sql<{ id: string }>(
    "select id from push_subscriptions where endpoint = $1 and p256dh = $2 and auth = $3",
    [endpoint, p256dh, auth],
  );
  if (!known[0]) return json({ error: "Unknown subscription." }, 403, request);
  if (!(await scanAllowed(`push:${endpoint}`, 6))) return json({ error: "Try again in a few minutes." }, 429, request);
  const sent = await dispatchDue(endpoint);
  return json({ ok: true, sent }, 200, request);
}
