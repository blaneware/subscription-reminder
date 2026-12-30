import { createPublicKey, createVerify } from "node:crypto";

type Jwk = { kid: string; kty: string; n: string; e: string; alg?: string };

let cached: { at: number; keys: Jwk[] } | null = null;

function decodePart(part: string): Buffer {
  return Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

async function keys(): Promise<Jwk[]> {
  if (cached && Date.now() - cached.at < 60 * 60 * 1000) return cached.keys;
  const response = await fetch("https://token.actions.githubusercontent.com/.well-known/jwks");
  if (!response.ok) throw new Error("Could not load GitHub signing keys");
  const body = (await response.json()) as { keys?: Jwk[] };
  cached = { at: Date.now(), keys: body.keys ?? [] };
  return cached.keys;
}

export async function githubActionsTokenOk(token: string): Promise<boolean> {
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const header = JSON.parse(decodePart(parts[0]).toString("utf8")) as { kid?: string; alg?: string };
  const payload = JSON.parse(decodePart(parts[1]).toString("utf8")) as {
    iss?: string;
    aud?: string | string[];
    exp?: number;
    repository?: string;
    ref?: string;
  };
  if (header.alg !== "RS256" || !header.kid) return false;
  if (payload.iss !== "https://token.actions.githubusercontent.com") return false;
  const audience = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audience.includes("trial-alarm-reminders")) return false;
  if (
    payload.repository !== "blaneware/trial-alarm"
    && payload.repository !== "blaneware/subscription-reminder"
    && payload.repository !== "blaneware/blaneware.github.io"
  ) return false;
  if (payload.ref !== "refs/heads/main") return false;
  if (!payload.exp || payload.exp * 1000 < Date.now()) return false;
  const jwk = (await keys()).find((key) => key.kid === header.kid);
  if (!jwk) return false;
  const verifier = createVerify("RSA-SHA256");
  verifier.update(`${parts[0]}.${parts[1]}`);
  return verifier.verify(createPublicKey({ key: jwk, format: "jwk" }), decodePart(parts[2]));
}
