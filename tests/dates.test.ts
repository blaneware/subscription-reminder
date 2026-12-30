import test from "node:test";
import assert from "node:assert/strict";
import { addDays, addMonths, daysInMonth, parseISODate, toISODate } from "../src/lib/dates.ts";
import { buildIcs } from "../src/lib/ics.ts";
import { chargeDateOf, costBreakdown } from "../src/lib/money.ts";
import type { AlarmItem } from "../src/lib/types.ts";

test("month ends clamp instead of spilling into the next month", () => {
  assert.equal(toISODate(addMonths({ y: 2026, m: 1, d: 31 }, 1)), "2026-02-28");
  assert.equal(toISODate(addMonths({ y: 2024, m: 1, d: 31 }, 1)), "2024-02-29");
  assert.equal(toISODate(addMonths({ y: 2026, m: 3, d: 31 }, 1)), "2026-04-30");
});

test("leap years and day math", () => {
  assert.equal(daysInMonth(2024, 2), 29);
  assert.equal(daysInMonth(2025, 2), 28);
  assert.equal(daysInMonth(2026, 2), 28);
  assert.equal(toISODate(addDays({ y: 2024, m: 2, d: 28 }, 1)), "2024-02-29");
  assert.equal(toISODate(addDays({ y: 2025, m: 2, d: 28 }, 1)), "2025-03-01");
  assert.equal(parseISODate("2026-02-29"), null);
  assert.equal(parseISODate("2024-02-29")?.d, 29);
});

function item(partial: Partial<AlarmItem>): AlarmItem {
  return {
    id: "t1",
    serviceId: null,
    name: "Sample",
    kind: "trial",
    startDate: "2026-01-31",
    lengthValue: 1,
    lengthUnit: "months",
    endDate: null,
    amount: 10,
    apr: null,
    balance: null,
    cycle: "monthly",
    cancelUrl: "https://example.com/cancel",
    calendarAdded: false,
    canceledInTime: false,
    canceledAt: null,
    example: false,
    createdAt: "2026-01-31",
    priceHikeNote: null,
    bonusAmount: null,
    minSpend: null,
    spentSoFar: null,
    ...partial,
  };
}

test("charge date uses months and exact end dates", () => {
  assert.equal(toISODate(chargeDateOf(item({}))!), "2026-02-28");
  assert.equal(toISODate(chargeDateOf(item({ endDate: "2026-03-15", lengthValue: null, lengthUnit: null }))!), "2026-03-15");
  assert.equal(toISODate(chargeDateOf(item({ startDate: "2026-12-20", lengthValue: 14, lengthUnit: "days" }))!), "2027-01-03");
});

test("12-month forget cost counts monthly charges inside the window", () => {
  const cost = costBreakdown(
    item({ startDate: "2026-12-01", lengthValue: 1, lengthUnit: "months", amount: 12.99, cycle: "monthly" }),
    { y: 2026, m: 12, d: 30 },
  );
  assert.equal(cost.chargeCount, 12);
  assert.equal(cost.forgetCost, 155.88);
});

test("apr estimate shows the simple math", () => {
  const cost = costBreakdown(
    item({ kind: "apr", balance: 2000, apr: 24.99, amount: 0, endDate: "2027-06-01" }),
    { y: 2026, m: 12, d: 30 },
  );
  assert.equal(cost.estimate, true);
  assert.equal(cost.forgetCost, 499.8);
  assert.match(cost.math, /2000|2,000/);
});

test("ongoing subscription counts monthly renewals and keeps the price note", () => {
  const cost = costBreakdown(
    item({
      kind: "subscription",
      startDate: "2026-12-01",
      lengthValue: null,
      lengthUnit: null,
      endDate: "2027-01-15",
      amount: 15.49,
      cycle: "monthly",
      priceHikeNote: "Notice says the price changes in March.",
    }),
    { y: 2026, m: 12, d: 30 },
  );
  assert.equal(cost.chargeCount, 12);
  assert.equal(cost.forgetCost, 185.88);
  assert.match(cost.math, /renews/);
  assert.match(cost.math, /Notice says the price changes in March/);
});

test("card bonus math uses the amounts the person entered", () => {
  const cost = costBreakdown(
    item({
      kind: "signup_bonus",
      endDate: "2027-03-01",
      lengthValue: null,
      lengthUnit: null,
      amount: 200,
      bonusAmount: 200,
      minSpend: 500,
      spentSoFar: 120,
    }),
    { y: 2026, m: 12, d: 30 },
  );
  assert.equal(cost.forgetCost, 200);
  assert.match(cost.math, /\$380\.00 left/);
  assert.match(cost.math, /Mar 1, 2027/);
  assert.doesNotMatch(cost.math, /2027-03-01/);
  assert.match(cost.math, /you entered/);
});

test("card bonus calendar uses 30, 14, and 3 day alarms", () => {
  const ics = buildIcs([
    item({
      name: "Example card bonus",
      kind: "signup_bonus",
      endDate: "2027-03-31",
      lengthValue: null,
      lengthUnit: null,
      amount: 200,
      bonusAmount: 200,
      minSpend: 500,
      spentSoFar: 0,
    }),
  ]);
  assert.match(ics, /TRIGGER:-P30D/);
  assert.match(ics, /TRIGGER:-P14D/);
  assert.match(ics, /TRIGGER:-P3D/);
  assert.equal(ics.includes("TRIGGER:-P1D"), false);
  assert.match(ics, /bonus deadline/);
});

test("ics includes two alarms and Apple-friendly date fields", () => {
  const ics = buildIcs([
    item({
      name: "Spotify",
      startDate: "2026-12-01",
      lengthValue: 30,
      lengthUnit: "days",
      amount: 12.99,
      cancelUrl: "https://www.spotify.com/us/account/subscription/manage/",
    }),
  ]);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /TRIGGER:-P3D/);
  assert.match(ics, /TRIGGER:-P1D/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261231/);
  assert.match(ics, /Spotify/);
  assert.match(ics, /12\.99/);
  assert.equal(ics.includes("\r\n"), true);
});
