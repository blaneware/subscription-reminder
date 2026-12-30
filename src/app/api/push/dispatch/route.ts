import { json, options } from "../../../../lib/http";
import { sql } from "../../../../lib/db";
import { dispatchDue } from "../../../../lib/pushDispatch";
import { pushEndpointIsSafe } from "../../../../lib/pushEndpoint";

export function OPTIONS() {
  return options();
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { endpoint?: string } | null;
  const endpoint = body?.endpoint ?? "";
  if (!(await pushEndpointIsSafe(endpoint))) {
    return json({ error: "Missing subscription." }, 400);
  }
  const known = await sql<{ id: string }>("select id from push_subscriptions where endpoint = $1", [endpoint]);
  if (!known[0]) return json({ error: "Unknown subscription." }, 403);
  const sent = await dispatchDue(endpoint);
  return json({ ok: true, sent });
}
