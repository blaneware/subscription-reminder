import {
  addDays,
  addMonths,
  compareDates,
  diffDays,
  formatShortDate,
  parseISODate,
  toISODate,
  type YMD,
} from "./dates";
import type { AlarmItem, BillingCycle } from "./types";

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(value: number): string {
  return roundMoney(value).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

export function chargeDateOf(item: AlarmItem): YMD | null {
  if (item.endDate) return parseISODate(item.endDate);
  const start = parseISODate(item.startDate);
  if (!start || item.lengthValue == null || !item.lengthUnit) return null;
  if (item.lengthValue < 0) return null;
  return item.lengthUnit === "days"
    ? addDays(start, item.lengthValue)
    : addMonths(start, item.lengthValue);
}

function addCycle(date: YMD, cycle: BillingCycle): YMD {
  if (cycle === "weekly") return addDays(date, 7);
  if (cycle === "yearly") return addMonths(date, 12);
  return addMonths(date, 1);
}

export function chargesInNextYear(item: AlarmItem, today: YMD): YMD[] {
  const charge = chargeDateOf(item);
  if (!charge) return [];
  const windowEnd = addMonths(today, 12);
  const dates: YMD[] = [];

  if (item.kind === "annual_fee" || item.kind === "apr" || item.kind === "signup_bonus") {
    if (compareDates(charge, today) >= 0 && compareDates(charge, windowEnd) < 0) {
      dates.push(charge);
    }
    return dates;
  }

  let cursor = charge;
  let guard = 0;
  while (compareDates(cursor, today) < 0 && guard < 600) {
    cursor = addCycle(cursor, item.cycle);
    guard += 1;
  }
  while (compareDates(cursor, windowEnd) < 0 && guard < 700) {
    if (compareDates(cursor, today) >= 0) dates.push(cursor);
    cursor = addCycle(cursor, item.cycle);
    guard += 1;
  }
  return dates;
}

export type CostBreakdown = {
  chargeDate: YMD | null;
  daysUntil: number | null;
  chargeAmount: number;
  forgetCost: number;
  chargeCount: number;
  estimate: boolean;
  math: string;
};

export function costBreakdown(item: AlarmItem, today: YMD): CostBreakdown {
  const chargeDate = chargeDateOf(item);
  const daysUntil = chargeDate ? diffDays(today, chargeDate) : null;

  if (item.kind === "apr") {
    const balance = Math.max(0, item.balance ?? 0);
    const apr = Math.max(0, item.apr ?? 0);
    const interest = roundMoney(balance * (apr / 100));
    return {
      chargeDate,
      daysUntil,
      chargeAmount: interest,
      forgetCost: interest,
      chargeCount: 1,
      estimate: true,
      math: `${formatMoney(balance)} × ${apr}% = ${formatMoney(interest)} estimated interest over 12 months if that balance is still unpaid after the promo ends. This is a simple estimate. Your card may compound interest daily, and payments change the real number.`,
    };
  }

  if (item.kind === "annual_fee") {
    const fee = Math.max(0, item.amount);
    const inWindow = chargeDate
      ? compareDates(chargeDate, today) >= 0 && compareDates(chargeDate, addMonths(today, 12)) < 0
      : false;
    return {
      chargeDate,
      daysUntil,
      chargeAmount: fee,
      forgetCost: inWindow ? fee : 0,
      chargeCount: inWindow ? 1 : 0,
      estimate: false,
      math: inWindow
        ? `The ${formatMoney(fee)} annual fee is set to post on ${chargeDate ? toISODate(chargeDate) : "the date you entered"}.`
        : `The ${formatMoney(fee)} annual fee is outside the next 12 months, so it is not in this year's total.`,
    };
  }

  if (item.kind === "signup_bonus") {
    const bonus = Math.max(0, item.bonusAmount ?? item.amount);
    const minSpend = Math.max(0, item.minSpend ?? 0);
    const spent = Math.max(0, item.spentSoFar ?? 0);
    const left = roundMoney(Math.max(0, minSpend - spent));
    const met = minSpend > 0 && spent >= minSpend;
    const deadline = chargeDate ? formatShortDate(chargeDate) : "the deadline you entered";
    return {
      chargeDate,
      daysUntil,
      chargeAmount: bonus,
      forgetCost: bonus,
      chargeCount: 1,
      estimate: false,
      math: met
        ? `Spent ${formatMoney(spent)} of the ${formatMoney(minSpend)} minimum. The spend is met. The ${formatMoney(bonus)} bonus stays on the list until you mark it earned. These figures are the ones you entered.`
        : `Spend ${formatMoney(minSpend)} by ${deadline} to earn ${formatMoney(bonus)}. Spent so far ${formatMoney(spent)}. ${formatMoney(left)} left. If the deadline passes short, ${formatMoney(bonus)} is the amount at risk. These figures are the ones you entered.`,
    };
  }

  const dates = chargesInNextYear(item, today);
  const price = Math.max(0, item.amount);
  const forgetCost = roundMoney(price * dates.length);
  const cycleLabel =
    item.cycle === "weekly" ? "week" : item.cycle === "yearly" ? "year" : "month";
  const renewWord = item.kind === "subscription" ? "renews" : "charges";
  const hike = item.kind === "subscription" && item.priceHikeNote?.trim()
    ? ` Price note: ${item.priceHikeNote.trim()}`
    : "";
  const kindLead =
    item.kind === "intro"
      ? "After the intro price ends, "
      : item.kind === "trial"
        ? "After the trial ends, "
        : "";
  return {
    chargeDate,
    daysUntil,
    chargeAmount: price,
    forgetCost,
    chargeCount: dates.length,
    estimate: false,
    math:
      dates.length === 0
        ? `No ${formatMoney(price)} charge falls in the next 12 months from today.${hike}`
        : `${kindLead}${dates.length} ${cycleLabel}${dates.length === 1 ? "" : "s"} × ${formatMoney(price)} = ${formatMoney(forgetCost)} if this ${renewWord} through the next 12 months.${hike}`,
  };
}

export function totals(items: AlarmItem[], today: YMD) {
  let atRisk = 0;
  let saved = 0;
  let caught = 0;
  for (const item of items) {
    const cost = costBreakdown(item, today).forgetCost;
    if (item.canceledInTime) {
      saved += cost;
      caught += 1;
    } else {
      atRisk += cost;
    }
  }
  return {
    atRisk: roundMoney(atRisk),
    saved: roundMoney(saved),
    protecting: roundMoney(atRisk + saved),
    caught,
    active: items.filter((item) => !item.canceledInTime).length,
  };
}
