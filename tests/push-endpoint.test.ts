import test from "node:test";
import assert from "node:assert/strict";
import { isAllowedPushEndpoint, isPushKey } from "../src/lib/pushEndpoint.ts";

test("push endpoints must belong to a browser push service", () => {
  assert.equal(isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/abc"), true);
  assert.equal(isAllowedPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc"), true);
  assert.equal(isAllowedPushEndpoint("https://web.push.apple.com/abc"), true);
  assert.equal(isAllowedPushEndpoint("https://api.push.apple.com/abc"), true);
  assert.equal(isAllowedPushEndpoint("https://db5.notify.windows.com/w/?token=abc"), true);
  assert.equal(isAllowedPushEndpoint("https://example.com/push"), false);
  assert.equal(isAllowedPushEndpoint("https://127.0.0.1/push"), false);
  assert.equal(isAllowedPushEndpoint("https://fcm.googleapis.com.evil.example/push"), false);
  assert.equal(isAllowedPushEndpoint("http://fcm.googleapis.com/fcm/send/abc"), false);
  assert.equal(isAllowedPushEndpoint("https://user:pass@fcm.googleapis.com/fcm/send/abc"), false);
});

test("push keys must be base64url", () => {
  assert.equal(isPushKey("abcDEF123_-xyzABC"), true);
  assert.equal(isPushKey("short"), false);
  assert.equal(isPushKey("not a key!!!!!!!!"), false);
});
