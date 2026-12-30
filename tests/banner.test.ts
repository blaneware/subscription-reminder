import test from "node:test";
import assert from "node:assert/strict";
import { statusBanner } from "../src/lib/copy.ts";
import { addDays, toISODate, type YMD } from "../src/lib/dates.ts";
import type { AlarmItem } from "../src/lib/types.ts";

const today: YMD = { y: 2026, m: 12, d: 30 };

function item(partial: Partial<AlarmItem>): AlarmItem {
  return {
    id: partial.id ?? "t1",
    serviceId: null,
    name: partial.name ?? "Sample",
    kind: "subscription",
    startDate: partial.startDate ?? "2026-12-01",
    lengthValue: null,
    lengthUnit: "months",
    endDate: partial.endDate ?? null,
    amount: 12.99,
    apr: null,
    balance: null,
    cycle: "monthly",
    cancelUrl: "https://example.com/cancel",
    calendarAdded: false,
    canceledInTime: partial.canceledInTime ?? false,
    canceledAt: null,
    example: false,
    createdAt: "2026-12-01",
    priceHikeNote: null,
    bonusAmount: null,
    minSpend: null,
    spentSoFar: null,
  };
}

test("status banner asks for a first item when nothing is tracked", () => {
  assert.equal(statusBanner([], today), "Add your first subscription and I'll watch it for you.");
  assert.equal(
    statusBanner([item({ canceledInTime: true })], today),
    "Add your first subscription and I'll watch it for you.",
  );
});

test("status banner stays calm when nothing renews this week", () => {
  const later = toISODate(addDays(today, 12));
  assert.equal(
    statusBanner([item({ name: "Netflix", endDate: later })], today),
    "Nice work 💪 Nothing renews this week, so your money stays put.",
  );
});

test("status banner names the soonest renewal and counts the rest", () => {
  const inThree = toISODate(addDays(today, 3));
  const tomorrow = toISODate(addDays(today, 1));
  const todayIso = toISODate(today);
  assert.equal(
    statusBanner([item({ name: "Spotify", endDate: inThree })], today),
    "Heads up: Spotify renews in 3 days. Cancel or keep, your call.",
  );
  assert.equal(
    statusBanner([item({ name: "Hulu", endDate: tomorrow })], today),
    "Heads up: Hulu renews tomorrow. Cancel or keep, your call.",
  );
  assert.equal(
    statusBanner([item({ name: "Netflix", endDate: todayIso })], today),
    "Heads up: Netflix renews today. Cancel or keep, your call.",
  );
  assert.equal(
    statusBanner(
      [
        item({ id: "a", name: "Spotify", endDate: inThree }),
        item({ id: "b", name: "Hulu", endDate: tomorrow }),
        item({ id: "c", name: "Disney+", endDate: toISODate(addDays(today, 6)) }),
      ],
      today,
    ),
    "Heads up: Hulu renews tomorrow. Cancel or keep, your call. +2 more",
  );
});
