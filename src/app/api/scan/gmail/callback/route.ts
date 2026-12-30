import { NextResponse } from "next/server";
import { finishGmailScan } from "../../../../../lib/gmailScan";
import { scanId } from "../../../../../lib/scanLimit";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const googleError = url.searchParams.get("error") ?? "";
  if (googleError || !code || !scanId(state) || code.length > 2048) {
    return NextResponse.redirect("https://trial-alarm.apps.grok.bot/?scan=error");
  }
  try {
    await finishGmailScan(code, state);
    return NextResponse.redirect(`https://trial-alarm.apps.grok.bot/?scan=${encodeURIComponent(state)}`);
  } catch {
    return NextResponse.redirect("https://trial-alarm.apps.grok.bot/?scan=error");
  }
}
