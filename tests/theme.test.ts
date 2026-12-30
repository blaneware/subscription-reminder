import test from "node:test";
import assert from "node:assert/strict";
import { nextThemeChoice, readThemeChoice, themeIsDark } from "../src/lib/theme.ts";

test("theme choice defaults to auto and cycles auto, light, dark", () => {
  assert.equal(readThemeChoice(null), "auto");
  assert.equal(readThemeChoice("nope"), "auto");
  assert.equal(nextThemeChoice("auto"), "light");
  assert.equal(nextThemeChoice("light"), "dark");
  assert.equal(nextThemeChoice("dark"), "auto");
});

test("auto follows the system and light or dark ignore it", () => {
  assert.equal(themeIsDark("auto", true), true);
  assert.equal(themeIsDark("auto", false), false);
  assert.equal(themeIsDark("light", true), false);
  assert.equal(themeIsDark("dark", false), true);
});
