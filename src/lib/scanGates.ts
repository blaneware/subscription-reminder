export function plaidConfigured(): boolean {
  return Boolean(process.env.PLAID_CLIENT_ID?.trim() && process.env.PLAID_SECRET?.trim());
}

export function plaidReady(): boolean {
  return process.env.PLAID_SCAN_ENABLED === "true" && plaidConfigured() && plaidEnv() !== null;
}

export function plaidEnv(): "sandbox" | "production" | null {
  const env = (process.env.PLAID_ENV ?? "sandbox").trim().toLowerCase();
  if (env === "sandbox") return "sandbox";
  if (env === "production" && process.env.PLAID_PRODUCTION_APPROVED === "true") return "production";
  return null;
}

export function plaidHost(): string {
  return plaidEnv() === "production" ? "https://production.plaid.com" : "https://sandbox.plaid.com";
}

export function gmailReady(): boolean {
  return process.env.GMAIL_SCAN_ENABLED === "true"
    && Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}
