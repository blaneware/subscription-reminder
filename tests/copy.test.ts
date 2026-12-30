import test from "node:test";
import assert from "node:assert/strict";
import { milestoneLine } from "../src/lib/copy.ts";

test("the $100 celebration uses the exact saved amount", () => {
  assert.equal(milestoneLine(100, 116.91), "Congrats, you just dodged $116.91!");
  assert.equal(milestoneLine(100, 100), "Congrats, you just dodged $100.00!");
});

test("higher club lines stay club names", () => {
  assert.equal(milestoneLine(500, 540.25), "Congrats, $500 club!");
  assert.equal(milestoneLine(1000, 1200), "Congrats, $1,000 club!");
  assert.equal(milestoneLine(25, 25), null);
});
