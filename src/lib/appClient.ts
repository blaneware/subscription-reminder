import { apiBase } from "./storage";

let cached: { token: string; until: number } | null = null;

function leadingZeroBits(bytes: Uint8Array): number {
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

async function solveChallenge(challenge: string, bits: number): Promise<string> {
  const encoder = new TextEncoder();
  for (let i = 0; i < 2_000_000; i += 1) {
    const solution = i.toString(16);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(`${challenge}:${solution}`)));
    if (leadingZeroBits(digest) >= bits) return solution;
  }
  throw new Error("Could not start that request.");
}

async function appToken(): Promise<string> {
  if (cached && cached.until > Date.now() + 60_000) return cached.token;
  const challengeRes = await fetch(`${apiBase()}/api/app-token`);
  const challengeData = (await challengeRes.json().catch(() => null)) as { challenge?: string; bits?: number } | null;
  if (!challengeRes.ok || !challengeData?.challenge) throw new Error("Could not start that request.");
  const solution = await solveChallenge(challengeData.challenge, challengeData.bits ?? 12);
  const tokenRes = await fetch(`${apiBase()}/api/app-token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ challenge: challengeData.challenge, solution }),
  });
  const data = (await tokenRes.json().catch(() => null)) as { token?: string; expiresIn?: number } | null;
  if (!tokenRes.ok || !data?.token) throw new Error("Could not start that request.");
  cached = { token: data.token, until: Date.now() + Math.max(60, data.expiresIn ?? 1800) * 1000 };
  return cached.token;
}

export async function appFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await appToken();
  const headers = new Headers(init.headers);
  headers.set("x-sr-token", token);
  return fetch(`${apiBase()}${path}`, { ...init, headers });
}
