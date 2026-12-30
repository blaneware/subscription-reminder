import { appPageAllowed, issueAppChallenge, redeemAppChallenge } from "../../../lib/appToken";
import { json, options } from "../../../lib/http";
import { scanAllowed, scanClient } from "../../../lib/scanLimit";

export function OPTIONS(request: Request) {
  return options(request);
}

export async function GET(request: Request) {
  if (!appPageAllowed(request)) return json({ error: "Not allowed." }, 403, request);
  if (!(await scanAllowed(`token:${scanClient(request)}`, 80))) {
    return json({ error: "Try again in a few minutes." }, 429, request);
  }
  return json({ challenge: await issueAppChallenge(), bits: 12 }, 200, request);
}

export async function POST(request: Request) {
  if (!appPageAllowed(request)) return json({ error: "Not allowed." }, 403, request);
  if (!(await scanAllowed(`token-solve:${scanClient(request)}`, 80))) {
    return json({ error: "Try again in a few minutes." }, 429, request);
  }
  const body = (await request.json().catch(() => null)) as { challenge?: string; solution?: string } | null;
  const challenge = typeof body?.challenge === "string" ? body.challenge : "";
  const solution = typeof body?.solution === "string" ? body.solution : "";
  if (!challenge || challenge.length > 200 || !solution) return json({ error: "Not allowed." }, 403, request);
  const token = await redeemAppChallenge(challenge, solution);
  if (!token) return json({ error: "Not allowed." }, 403, request);
  return json({ token, expiresIn: 1800 }, 200, request);
}
