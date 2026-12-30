import test from "node:test";
import assert from "node:assert/strict";
import { mailReady } from "../src/lib/mail.ts";
import { reminderText } from "../src/lib/reminderCopy.ts";
import { needsHomeScreenForAlerts } from "../src/lib/install.ts";

test("email stays off until a provider secret exists", () => {
  assert.equal(mailReady(), false);
});

test("reminder copy includes the real item and an unsubscribe link", () => {
  const text = reminderText("Spotify", "2027-01-13", 3, "https://blaneware.github.io/subscription-reminder/unsubscribe/?token=abc");
  assert.match(text, /Use your subscriptions\. Don't let them use you\./);
  assert.match(text, /I worry about the renewals so you don't have to\./);
  assert.match(text, /Spotify charges in 3 days/);
  assert.match(text, /unsubscribe/i);
  assert.doesNotMatch(text, /phone/i);
});

test("card bonus reminder talks about the spend deadline", () => {
  const text = reminderText("Example card bonus", "2027-03-31", 14, "https://blaneware.github.io/subscription-reminder/unsubscribe/?token=abc", "bonus");
  assert.match(text, /spend deadline is in 14 days/);
  assert.match(text, /does not guess those terms/);
  assert.doesNotMatch(text, /charges in/);
});

test("iPhone Safari asks for a Home Screen install before alerts", () => {
  assert.equal(needsHomeScreenForAlerts({
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
    platform: "iPhone",
    maxTouchPoints: 5,
    displayModeStandalone: false,
    navigatorStandalone: false,
  }), true);
  assert.equal(needsHomeScreenForAlerts({
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
    platform: "iPhone",
    maxTouchPoints: 5,
    displayModeStandalone: false,
    navigatorStandalone: true,
  }), false);
  assert.equal(needsHomeScreenForAlerts({
    userAgent: "Mozilla/5.0 (Linux; Android 14)",
    platform: "Linux armv8l",
    maxTouchPoints: 5,
    displayModeStandalone: false,
    navigatorStandalone: false,
  }), false);
});
