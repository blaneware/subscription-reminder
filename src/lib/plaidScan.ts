import { randomUUID } from "node:crypto";
import { matchService } from "./serviceMatch";
import { plaidHost, plaidReady } from "./scanGates";
import type { FoundSubscription } from "./scanTypes";
import type { BillingCycle } from "./types";

type PlaidStream = {
  merchant_name?: string | null;
  description?: string | null;
  predicted_next_date?: string | null;
  frequency?: string | null;
  last_amount?: { amount?: number | null } | null;
  is_active?: boolean;
};

export async function createLinkToken(): Promise<string> {
  if (!plaidReady()) throw new Error("Bank scan is off");
  const body = await plaidPost("/link/token/create", {
    user: { client_user_id: randomUUID() },
    client_name: "Subscription Reminder",
    products: ["transactions"],
    country_codes: ["US"],
    language: "en",
  });
  if (typeof body.link_token !== "string") throw new Error("Plaid did not return a link token");
  return body.link_token;
}

export async function scanPublicToken(publicToken: string): Promise<{ finds: FoundSubscription[]; disconnected: boolean }> {
  if (!plaidReady()) throw new Error("Bank scan is off");
  const exchanged = await plaidPost("/item/public_token/exchange", { public_token: publicToken });
  const accessToken = typeof exchanged.access_token === "string" ? exchanged.access_token : "";
  if (!accessToken) throw new Error("Plaid did not return an access token");
  let finds: FoundSubscription[] = [];
  let scanError: unknown;
  try {
    const recurring = await recurringWhenReady(accessToken);
    finds = streamsToFinds(recurring);
  } catch (error) {
    scanError = error;
  }
  const disconnected = await disconnectItem(accessToken);
  if (scanError) throw scanError;
  if (!disconnected) throw new Error("Bank link could not be disconnected");
  return { finds, disconnected };
}

async function disconnectItem(accessToken: string): Promise<boolean> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const body = await plaidPost("/item/remove", { access_token: accessToken });
      if (!body.error_code) return true;
    } catch {
      // Retry the disconnect. The scan should not leave the bank link in place.
    }
  }
  return false;
}

export function streamsToFinds(streams: PlaidStream[]): FoundSubscription[] {
  return streams.flatMap((stream, index) => {
    if (stream.is_active === false) return [];
    const label = stream.merchant_name || stream.description || "";
    if (!label) return [];
    const matched = matchService(label);
    const amount = stream.last_amount?.amount;
    const price = typeof amount === "number" && Number.isFinite(amount) ? Math.abs(amount) : null;
    const cycle = cycleOf(stream.frequency);
    return [{
      id: `bank-${index}-${label}`,
      serviceId: matched?.id ?? null,
      name: matched?.name ?? label,
      price,
      cycle,
      nextCharge: upcoming(isoDate(stream.predicted_next_date), cycle),
      trialEnd: null,
      confidence: matched && price != null ? "high" : "medium",
      source: "bank" as const,
    }];
  });
}

async function recurringWhenReady(accessToken: string): Promise<PlaidStream[]> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const body = await plaidPost("/transactions/recurring/get", { access_token: accessToken });
    if (body.error_code === "PRODUCT_NOT_READY") {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      continue;
    }
    const streams = Array.isArray(body.outflow_streams) ? body.outflow_streams as PlaidStream[] : [];
    if (streams.length > 0 || attempt === 7) return streams;
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  return [];
}

async function plaidPost(path: string, payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  const response = await fetch(`${plaidHost()}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.PLAID_CLIENT_ID,
      secret: process.env.PLAID_SECRET,
      ...payload,
    }),
  });
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok && body.error_code !== "PRODUCT_NOT_READY") {
    throw new Error("Plaid request failed");
  }
  return body;
}

function cycleOf(frequency: string | null | undefined): BillingCycle | null {
  if (frequency === "MONTHLY") return "monthly";
  if (frequency === "ANNUALLY") return "yearly";
  if (frequency === "WEEKLY") return "weekly";
  return null;
}

function isoDate(value: string | null | undefined): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function upcoming(date: string | null, cycle: BillingCycle | null): string | null {
  if (!date || !cycle) return date;
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  let next = date;
  for (let step = 0; step < 24 && next < todayIso; step += 1) {
    const cursor = new Date(`${next}T00:00:00Z`);
    if (cycle === "yearly") cursor.setUTCFullYear(cursor.getUTCFullYear() + 1);
    else if (cycle === "weekly") cursor.setUTCDate(cursor.getUTCDate() + 7);
    else cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    next = cursor.toISOString().slice(0, 10);
  }
  return next;
}
