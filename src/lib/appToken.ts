import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

const TOKEN_TTL_MS = 30 * 60 * 1000;
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
export const POW_BITS = 12;
const GROK_ORIGIN = "https://subscription-reminder.apps.grok.bot";
const PAGES_PREFIX = "https://blaneware.github.io/subscription-reminder";

function safeEqualHex(left: string, right: string): boolean {
  if (!/^[0-9a-f]+$/.test(left) || left.length !== right.length) return false;
  const a = Buffer.from(left, "hex");
  const b = Buffer.from(right, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function signAppToken(secret: string, now = Date.now()): string {
  const exp = String(now + TOKEN_TTL_MS);
  const nonce = randomBytes(16).toString("hex");
  const payload = `${exp}.${nonce}`;
  const sig = createHmac("sha256", secret).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifyAppToken(secret: string, token: string, now = Date.now()): boolean {
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [exp, nonce, sig] = parts;
  if (!/^\d{10,16}$/.test(exp) || !/^[0-9a-f]{32}$/.test(nonce) || !/^[0-9a-f]{64}$/.test(sig)) return false;
  if (Number(exp) < now || Number(exp) > now + TOKEN_TTL_MS + 60_000) return false;
  const expected = createHmac("sha256", secret).update(`${exp}.${nonce}`).digest("hex");
  return safeEqualHex(sig, expected);
}

export function issueChallenge(secret: string, now = Date.now()): string {
  const exp = String(now + CHALLENGE_TTL_MS);
  const nonce = randomBytes(16).toString("hex");
  const payload = `${exp}.${nonce}`;
  const sig = createHmac("sha256", secret).update(`pow.${payload}`).digest("hex");
  return `${payload}.${sig}`;
}

export function challengeNonce(challenge: string): string | null {
  const nonce = challenge.split(".")[1] ?? "";
  return /^[0-9a-f]{32}$/.test(nonce) ? nonce : null;
}

function leadingZeroBits(bytes: Buffer): number {
  let bits = 0;
  for (const byte of bytes) {
    if (byte === 0) {
      bits += 8;
      continue;
    }
    for (let mask = 0x80; mask > 0; mask >>= 1) {
      if ((byte & mask) !== 0) return bits;
      bits += 1;
    }
  }
  return bits;
}

export function verifyChallenge(secret: string, challenge: string, solution: string, now = Date.now()): boolean {
  const parts = challenge.split(".");
  if (parts.length !== 3) return false;
  const [exp, nonce, sig] = parts;
  if (!/^\d{10,16}$/.test(exp) || !/^[0-9a-f]{32}$/.test(nonce) || !/^[0-9a-f]{64}$/.test(sig)) return false;
  if (!/^[0-9a-f]{1,16}$/.test(solution)) return false;
  if (Number(exp) < now || Number(exp) > now + CHALLENGE_TTL_MS + 60_000) return false;
  const expected = createHmac("sha256", secret).update(`pow.${exp}.${nonce}`).digest("hex");
  if (!safeEqualHex(sig, expected)) return false;
  const digest = createHash("sha256").update(`${challenge}:${solution}`).digest();
  return leadingZeroBits(digest) >= POW_BITS;
}

export function pagesRefererOk(referer: string): boolean {
  return referer === PAGES_PREFIX || referer.startsWith(`${PAGES_PREFIX}/`);
}

export function appPageAllowed(request: Request): boolean {
  const origin = request.headers.get("origin") ?? "";
  const referer = request.headers.get("referer") ?? "";
  if (!referer) return false;
  const host = new URL(request.url).hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    const localOrigin = origin === "" || origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:");
    const localReferer = referer.startsWith("http://localhost:") || referer.startsWith("http://127.0.0.1:");
    return localOrigin && localReferer;
  }
  const grokReferer = referer === GROK_ORIGIN || referer.startsWith(`${GROK_ORIGIN}/`);
  if (grokReferer && (origin === GROK_ORIGIN || origin === "")) return true;
  if (origin === "https://blaneware.github.io") return pagesRefererOk(referer);
  return false;
}

async function signingSecret(): Promise<string> {
  const existing = await sql<{ secret: string }>("select secret from app_keys where id = 'token'");
  if (existing[0]?.secret) return existing[0].secret;
  const secret = randomBytes(32).toString("hex");
  await sql("insert into app_keys (id, secret) values ('token', $1) on conflict (id) do nothing", [secret]);
  const again = await sql<{ secret: string }>("select secret from app_keys where id = 'token'");
  return again[0].secret;
}

export async function issueAppChallenge(): Promise<string> {
  return issueChallenge(await signingSecret());
}

export async function redeemAppChallenge(challenge: string, solution: string): Promise<string | null> {
  const secret = await signingSecret();
  if (!verifyChallenge(secret, challenge, solution)) return null;
  const nonce = challengeNonce(challenge);
  if (!nonce) return null;
  const inserted = await sql<{ nonce: string }>(
    "insert into app_challenges (nonce) values ($1) on conflict (nonce) do nothing returning nonce",
    [nonce],
  );
  if (!inserted[0]) return null;
  await sql("delete from app_challenges where used_at < now() - interval '1 day'");
  return signAppToken(secret);
}

export async function appTokenOk(request: Request): Promise<boolean> {
  if (!appPageAllowed(request)) return false;
  const token = request.headers.get("x-sr-token") ?? "";
  if (!token || token.length > 200) return false;
  return verifyAppToken(await signingSecret(), token);
}
