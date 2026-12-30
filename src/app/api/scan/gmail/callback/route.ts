import { NextResponse } from "next/server";
import { finishGmailScan, gmailClaimOk } from "../../../../../lib/gmailScan";
import { readCookie } from "../../../../../lib/http";
import { scanId } from "../../../../../lib/scanLimit";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const googleError = url.searchParams.get("error") ?? "";
  const claim = readCookie(request, "sr_gmail_claim");
  if (googleError || !code || !scanId(state) || code.length > 2048) {
    return NextResponse.redirect("https://subscription-reminder.apps.grok.bot/?scan=error");
  }
  try {
    if (!(await gmailClaimOk(state, claim))) {
      return NextResponse.redirect("https://subscription-reminder.apps.grok.bot/?scan=error");
    }
    await finishGmailScan(code, state, claim);
    return NextResponse.redirect(`https://subscription-reminder.apps.grok.bot/?scan=${encodeURIComponent(state)}`);
  } catch {
    return NextResponse.redirect("https://subscription-reminder.apps.grok.bot/?scan=error");
  }
}
