import test from "node:test";
import assert from "node:assert/strict";
import { findRecurring, parseCsv } from "../src/lib/statementScan.ts";
import { subscriptionFromReceipt } from "../src/lib/receiptScan.ts";
import { claimMatches, GMAIL_REDIRECT, gmailAuthUrl, hashClaim } from "../src/lib/gmailScan.ts";
import { createHash } from "node:crypto";
import { appPageAllowed, issueChallenge, signAppToken, verifyAppToken, verifyChallenge } from "../src/lib/appToken.ts";
import { corsHeaders, originAllowed } from "../src/lib/http.ts";
import { gmailReady, plaidEnv, plaidReady } from "../src/lib/scanGates.ts";
import { matchService } from "../src/lib/serviceMatch.ts";
import { rowsFromText } from "../src/lib/statementScan.ts";

const csv = `Date,Description,Amount
2026-10-12,NETFLIX.COM,-15.49
2026-11-12,NETFLIX.COM,-15.49
2026-12-12,NETFLIX.COM,-15.49
2026-10-03,SPOTIFY USA,-11.99
2026-11-03,SPOTIFY USA,-11.99
2026-12-01,COFFEE SHOP,-4.50
`;

test("statement scan finds monthly merchants and skips one-off charges", () => {
  const found = findRecurring(parseCsv(csv));
  assert.equal(found.length, 2);
  assert.equal(found[0].name, "Netflix");
  assert.equal(found[0].price, 15.49);
  assert.equal(found[0].cycle, "monthly");
  assert.equal(found[0].nextCharge, "2027-01-12");
  assert.equal(found[0].confidence, "high");
  assert.equal(found[1].name, "Spotify");
  assert.equal(found[1].price, 11.99);
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  assert.ok(found[1].nextCharge && found[1].nextCharge >= todayIso);
});

test("receipt scan keeps only prices and dates that are in the email", () => {
  const found = subscriptionFromReceipt(
    "Your Spotify Premium receipt. You were charged $11.99. Your plan renews on January 12, 2027. Billed monthly.",
    1,
  );
  assert.ok(found);
  assert.equal(found?.name, "Spotify");
  assert.equal(found?.price, 11.99);
  assert.equal(found?.nextCharge, "2027-01-12");
  assert.equal(found?.cycle, "monthly");
  const bare = subscriptionFromReceipt("Thanks for trying Hulu.", 2);
  assert.equal(bare, null);
});

test("bank and Gmail stay off until their keys exist", () => {
  assert.equal(plaidReady(), false);
  assert.equal(gmailReady(), false);
  assert.equal(plaidEnv(), "sandbox");
});

test("YouTube TV is not mistaken for YouTube Premium", () => {
  assert.equal(matchService("YOUTUBE TV")?.name, "YouTube TV");
  assert.equal(matchService("YouTube Premium")?.name, "YouTube Premium");
});

test("statement text keeps the price that is printed on the row", () => {
  const rows = rowsFromText("2026-10-12 NETFLIX.COM $15.49\n2026-11-12 NETFLIX.COM $15.49");
  assert.equal(rows.length, 2);
  assert.equal(rows[0].amount, 15.49);
});

test("Gmail sign-in returns to the GitHub Pages callback", () => {
  assert.equal(GMAIL_REDIRECT, "https://blaneware.github.io/trial-alarm/gmail-callback.html");
  const url = new URL(gmailAuthUrl("scan-state"));
  assert.equal(url.searchParams.get("redirect_uri"), GMAIL_REDIRECT);
  assert.equal(url.searchParams.get("scope"), "https://www.googleapis.com/auth/gmail.readonly");
  assert.equal(url.searchParams.get("state"), "scan-state");
});

test("reminder and alert writes need the app origin", () => {
  const allowed = new Request("https://subscription-reminder.apps.grok.bot/api/reminders", {
    headers: { origin: "https://subscription-reminder.apps.grok.bot" },
  });
  const pages = new Request("https://subscription-reminder.apps.grok.bot/api/reminders", {
    headers: { origin: "https://blaneware.github.io" },
  });
  const other = new Request("https://subscription-reminder.apps.grok.bot/api/reminders", {
    headers: { origin: "https://example.com" },
  });
  const missing = new Request("https://subscription-reminder.apps.grok.bot/api/reminders");
  assert.equal(originAllowed(allowed), true);
  assert.equal(originAllowed(pages), true);
  assert.equal(originAllowed(other), false);
  assert.equal(originAllowed(missing), false);
});

test("reminder writes need a page referrer and a signed app token", () => {
  const secret = "test-secret";
  const token = signAppToken(secret, 1_700_000_000_000);
  assert.equal(verifyAppToken(secret, token, 1_700_000_000_000), true);
  assert.equal(verifyAppToken(secret, token, 1_700_000_000_000 + 31 * 60 * 1000), false);
  assert.equal(verifyAppToken("other-secret", token, 1_700_000_000_000), false);
  const pages = new Request("https://subscription-reminder.apps.grok.bot/api/reminders", {
    headers: {
      origin: "https://blaneware.github.io",
      referer: "https://blaneware.github.io/subscription-reminder/",
    },
  });
  const sibling = new Request("https://subscription-reminder.apps.grok.bot/api/reminders", {
    headers: {
      origin: "https://blaneware.github.io",
      referer: "https://blaneware.github.io/orange-beach-seawall/",
    },
  });
  const bare = new Request("https://subscription-reminder.apps.grok.bot/api/reminders", {
    headers: { origin: "https://subscription-reminder.apps.grok.bot" },
  });
  assert.equal(appPageAllowed(pages), true);
  assert.equal(appPageAllowed(sibling), false);
  assert.equal(appPageAllowed(bare), false);
  const sameOriginGet = new Request("https://subscription-reminder.apps.grok.bot/api/app-token", {
    headers: { referer: "https://subscription-reminder.apps.grok.bot/" },
  });
  assert.equal(appPageAllowed(sameOriginGet), true);
  const challengeSecret = "challenge-secret";
  const challenge = issueChallenge(challengeSecret, 1_700_000_000_000);
  let solution = "";
  for (let i = 0; i < 200_000; i += 1) {
    const candidate = i.toString(16);
    const digest = createHash("sha256").update(`${challenge}:${candidate}`).digest();
    if (digest[0] === 0 && (digest[1] & 0xf0) === 0) {
      solution = candidate;
      break;
    }
  }
  assert.ok(solution);
  assert.equal(verifyChallenge(challengeSecret, challenge, solution, 1_700_000_000_000), true);
  assert.equal(verifyChallenge(challengeSecret, challenge, "ffff", 1_700_000_000_000), false);
  const siblingCors = corsHeaders(sibling) as Record<string, string>;
  const pagesCors = corsHeaders(pages) as Record<string, string>;
  assert.equal(siblingCors["Access-Control-Allow-Origin"], undefined);
  assert.equal(pagesCors["Access-Control-Allow-Origin"], "https://blaneware.github.io");
});

test("gmail results need the claim from the browser that started the scan", () => {
  const claim = "browser-claim";
  assert.equal(claimMatches(claim, hashClaim(claim)), true);
  assert.equal(claimMatches("other-browser", hashClaim(claim)), false);
  assert.equal(claimMatches(claim, null), false);
});
