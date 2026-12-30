import {
  addDays,
  addMonths,
  compareDates,
  diffDays,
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

  if (item.kind === "annual_fee" || item.kind === "apr") {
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

  const dates = chargesInNextYear(item, today);
  const price = Math.max(0, item.amount);
  const forgetCost = roundMoney(price * dates.length);
  const cycleLabel =
    item.cycle === "weekly" ? "week" : item.cycle === "yearly" ? "year" : "month";
  return {
    chargeDate,
    daysUntil,
    chargeAmount: price,
    forgetCost,
    chargeCount: dates.length,
    estimate: false,
    math:
      dates.length === 0
        ? `No ${formatMoney(price)} charge falls in the next 12 months from today.`
        : `${dates.length} ${cycleLabel}${dates.length === 1 ? "" : "s"} × ${formatMoney(price)} = ${formatMoney(forgetCost)} if this renews through the next 12 months.`,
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
