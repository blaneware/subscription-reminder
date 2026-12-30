import type { BillingCycle } from "./types";

export type FoundSubscription = {
  id: string;
  serviceId: string | null;
  name: string;
  price: number | null;
  cycle: BillingCycle | null;
  nextCharge: string | null;
  trialEnd: string | null;
  confidence: "high" | "medium" | "low";
  source: "statement" | "bank" | "gmail";
};

export type ScanStatus = {
  plaid: boolean;
  gmail: boolean;
  plaidMode: "sandbox" | "production" | null;
};
