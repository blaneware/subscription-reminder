import { json, options, readCookie } from "../../../../../lib/http";
import { deleteScan, gmailClaimOk, takeGmailFinds } from "../../../../../lib/gmailScan";
import { scanId } from "../../../../../lib/scanLimit";

export function OPTIONS(request: Request) {
  return options(request);
}

async function allowed(request: Request, state: string): Promise<boolean> {
  if (!scanId(state)) return false;
  return gmailClaimOk(state, readCookie(request, "sr_gmail_claim"));
}

export async function GET(request: Request) {
  const state = new URL(request.url).searchParams.get("scan")?.trim() ?? "";
  if (!(await allowed(request, state))) return json({ error: "Missing scan." }, 404, request);
  return json({ finds: await takeGmailFinds(state) }, 200, request);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { scan?: string } | null;
  const state = body?.scan?.trim() ?? "";
  if (!(await allowed(request, state))) return json({ error: "Missing scan." }, 404, request);
  await deleteScan(state);
  return json({ ok: true }, 200, request);
}
