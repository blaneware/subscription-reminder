import { NextResponse } from "next/server";
import { startGmailScan } from "../../../../../lib/gmailScan";
import { gmailReady } from "../../../../../lib/scanGates";
import { scanAllowed, scanClient } from "../../../../../lib/scanLimit";

export async function GET(request: Request) {
  if (!gmailReady()) return NextResponse.redirect("https://trial-alarm.apps.grok.bot/?scan=soon");
  if (!scanAllowed(`gmail:${scanClient(request)}`)) {
    return NextResponse.redirect("https://trial-alarm.apps.grok.bot/?scan=error");
  }
  try {
    return NextResponse.redirect(await startGmailScan());
  } catch {
    return NextResponse.redirect("https://trial-alarm.apps.grok.bot/?scan=error");
  }
}
