import { NextResponse } from "next/server";
import { startGmailScan } from "../../../../../lib/gmailScan";
import { gmailReady } from "../../../../../lib/scanGates";
import { scanAllowed, scanClient } from "../../../../../lib/scanLimit";

export async function GET(request: Request) {
  if (!gmailReady()) return NextResponse.redirect("https://subscription-reminder.apps.grok.bot/?scan=soon");
  if (!(await scanAllowed(`gmail:${scanClient(request)}`))) {
    return NextResponse.redirect("https://subscription-reminder.apps.grok.bot/?scan=error");
  }
  try {
    const started = await startGmailScan();
    const response = NextResponse.redirect(started.url);
    response.cookies.set("sr_gmail_claim", started.claim, {
      httpOnly: true,
      secure: new URL(request.url).protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 15 * 60,
    });
    return response;
  } catch {
    return NextResponse.redirect("https://subscription-reminder.apps.grok.bot/?scan=error");
  }
}
