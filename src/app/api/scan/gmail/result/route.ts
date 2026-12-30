import { json, options } from "../../../../../lib/http";
import { deleteScan, takeGmailFinds } from "../../../../../lib/gmailScan";
import { scanId } from "../../../../../lib/scanLimit";

export function OPTIONS() {
  return options();
}

export async function GET(request: Request) {
  const state = new URL(request.url).searchParams.get("scan")?.trim() ?? "";
  if (!scanId(state)) return json({ error: "Missing scan." }, 400);
  return json({ finds: await takeGmailFinds(state) });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { scan?: string } | null;
  const state = body?.scan?.trim() ?? "";
  if (!scanId(state)) return json({ error: "Missing scan." }, 400);
  await deleteScan(state);
  return json({ ok: true });
}
