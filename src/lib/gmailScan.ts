import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { sql } from "./db";
import { gmailReady } from "./scanGates";
import { subscriptionFromReceipt } from "./receiptScan";
import type { FoundSubscription } from "./scanTypes";

const SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
export const GMAIL_REDIRECT = "https://blaneware.github.io/trial-alarm/gmail-callback.html";

export function gmailAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: GMAIL_REDIRECT,
    response_type: "code",
    scope: SCOPE,
    access_type: "online",
    prompt: "select_account",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export function hashClaim(claim: string): string {
  return createHash("sha256").update(claim).digest("hex");
}

export function claimMatches(claim: string, stored: string | null): boolean {
  if (!claim || !stored) return false;
  const left = Buffer.from(hashClaim(claim));
  const right = Buffer.from(stored);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function startGmailScan(): Promise<{ url: string; claim: string }> {
  if (!gmailReady()) throw new Error("Gmail scan is off");
  const state = randomUUID();
  const claim = randomBytes(32).toString("base64url");
  await sql("insert into scan_sessions (id, kind, secret) values ($1, 'gmail', $2)", [state, hashClaim(claim)]);
  return { url: gmailAuthUrl(state), claim };
}

export async function gmailClaimOk(state: string, claim: string): Promise<boolean> {
  const rows = await sql<{ secret: string | null }>(
    "select secret from scan_sessions where id = $1 and kind = 'gmail' and created_at > now() - interval '15 minutes'",
    [state],
  );
  return claimMatches(claim, rows[0]?.secret ?? null);
}

export async function finishGmailScan(code: string, state: string): Promise<void> {
  if (!gmailReady()) throw new Error("Gmail scan is off");
  const session = await sql<{ id: string }>(
    "select id from scan_sessions where id = $1 and kind = 'gmail' and created_at > now() - interval '15 minutes'",
    [state],
  );
  if (!session[0]) throw new Error("That Gmail sign-in expired");
  const token = await exchangeCode(code);
  try {
    const finds = await readReceipts(token);
    await sql("delete from scan_finds where session_id = $1", [state]);
    for (const find of finds) {
      await sql(
        `insert into scan_finds
          (id, session_id, service_id, name, price, cycle, next_charge, trial_end, confidence, source)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'gmail')`,
        [`${state}:${find.id}`, state, find.serviceId, find.name, find.price, find.cycle, find.nextCharge, find.trialEnd, find.confidence],
      );
    }
  } finally {
    await revoke(token);
  }
}

export async function takeGmailFinds(state: string): Promise<FoundSubscription[]> {
  const rows = await sql<{
    id: string;
    service_id: string | null;
    name: string;
    price: string | null;
    cycle: FoundSubscription["cycle"];
    next_charge: string | null;
    trial_end: string | null;
    confidence: FoundSubscription["confidence"];
  }>(
    `select id, service_id, name, price::text, cycle, next_charge::text, trial_end::text, confidence
     from scan_finds where session_id = $1`,
    [state],
  );
  await deleteScan(state);
  return rows.map((row) => ({
    id: row.id,
    serviceId: row.service_id,
    name: row.name,
    price: row.price == null ? null : Number(row.price),
    cycle: row.cycle,
    nextCharge: row.next_charge,
    trialEnd: row.trial_end,
    confidence: row.confidence,
    source: "gmail",
  }));
}

export async function deleteScan(state: string): Promise<void> {
  await sql("delete from scan_finds where session_id = $1", [state]);
  await sql("delete from scan_sessions where id = $1", [state]);
}

async function exchangeCode(code: string): Promise<string> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: GMAIL_REDIRECT,
      grant_type: "authorization_code",
    }),
  });
  const body = (await response.json().catch(() => ({}))) as { access_token?: string };
  if (!response.ok || !body.access_token) throw new Error("Google sign-in failed");
  return body.access_token;
}

async function readReceipts(token: string): Promise<FoundSubscription[]> {
  const query = encodeURIComponent("subject:(receipt OR subscription OR trial OR renewal OR membership) newer_than:2y");
  const list = await gmailGet(`/gmail/v1/users/me/messages?q=${query}&maxResults=20`, token);
  const messages = Array.isArray(list.messages) ? list.messages as { id?: string }[] : [];
  const finds: FoundSubscription[] = [];
  const seen = new Set<string>();
  for (const [index, message] of messages.entries()) {
    if (!message.id) continue;
    const full = await gmailGet(`/gmail/v1/users/me/messages/${encodeURIComponent(message.id)}?format=full`, token);
    const text = messageText(full);
    const find = subscriptionFromReceipt(text, index);
    if (!find || seen.has(find.name)) continue;
    seen.add(find.name);
    finds.push(find);
  }
  return finds;
}

async function gmailGet(path: string, token: string): Promise<Record<string, unknown>> {
  const response = await fetch(`https://gmail.googleapis.com${path}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error("Gmail read failed");
  return (await response.json()) as Record<string, unknown>;
}

function messageText(message: Record<string, unknown>): string {
  const payload = message.payload as { headers?: { name?: string; value?: string }[]; body?: { data?: string }; parts?: unknown[] } | undefined;
  const headers = payload?.headers ?? [];
  const subject = headers.find((header) => header.name?.toLowerCase() === "subject")?.value ?? "";
  const from = headers.find((header) => header.name?.toLowerCase() === "from")?.value ?? "";
  return `${from}\n${subject}\n${decodeParts(payload)}`.slice(0, 20000);
}

function decodeParts(part: { body?: { data?: string }; parts?: unknown[] } | undefined): string {
  if (!part) return "";
  const own = part.body?.data ? decode64(part.body.data) : "";
  const nested = (part.parts ?? []).map((child) => decodeParts(child as { body?: { data?: string }; parts?: unknown[] })).join("\n");
  return `${own}\n${nested}`;
}

function decode64(value: string): string {
  return Buffer.from(value.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
}

async function revoke(token: string): Promise<void> {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" }).catch(() => undefined);
}
