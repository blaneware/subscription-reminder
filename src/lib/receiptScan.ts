import { matchService } from "./serviceMatch";
import type { FoundSubscription } from "./scanTypes";
import type { BillingCycle } from "./types";

export function subscriptionFromReceipt(text: string, index: number): FoundSubscription | null {
  const matched = matchService(text);
  if (!matched) return null;
  const price = firstPrice(text);
  const trialEnd = dateNear(text, /(trial ends|trial end|free trial ends|ends on)\D{0,24}/i);
  const nextCharge = dateNear(text, /(renews on|renewal date|next charge|next billing|billed on|charges on)\D{0,24}/i);
  const cycle = cycleFromText(text);
  if (price == null && !trialEnd && !nextCharge) return null;
  return {
    id: `gmail-${matched.id}-${index}`,
    serviceId: matched.id,
    name: matched.name,
    price,
    cycle,
    nextCharge,
    trialEnd,
    confidence: price != null && (trialEnd || nextCharge) ? "high" : "medium",
    source: "gmail",
  };
}

function firstPrice(text: string): number | null {
  const match = /\$\s?(\d{1,4}(?:\.\d{2})?)/.exec(text);
  if (!match) return null;
  const price = Number(match[1]);
  return Number.isFinite(price) ? price : null;
}

function dateNear(text: string, label: RegExp): string | null {
  const match = label.exec(text);
  if (!match) return null;
  const slice = text.slice(match.index, match.index + 80);
  const iso = /\b(\d{4}-\d{2}-\d{2})\b/.exec(slice);
  if (iso) return iso[1];
  const named = /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2}),\s+(\d{4})\b/i.exec(slice);
  if (!named) return null;
  const month = MONTHS[named[1].slice(0, 3).toLowerCase()];
  if (!month) return null;
  return `${named[3]}-${month}-${named[2].padStart(2, "0")}`;
}

function cycleFromText(text: string): BillingCycle | null {
  if (/\b(annual|annually|yearly|per year|\/year)\b/i.test(text)) return "yearly";
  if (/\b(monthly|per month|\/month|a month)\b/i.test(text)) return "monthly";
  return null;
}

const MONTHS: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};
