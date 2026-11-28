import assert from "node:assert/strict";
import { test } from "node:test";
import { expiredUploadUrl } from "./expiry-url.mjs";
const issued = Date.UTC(2026, 10, 28, 16, 0, 0);
const url = new URL(
  "https://1ef6af2ea42e04515bdb4b4eca493c12.r2.cloudflarestorage.com/shirogram/staging/11111111-1111-4111-8111-111111111111",
);
url.search = new URLSearchParams({
  "X-Amz-Date": "20261128T160000Z",
  "X-Amz-Expires": "300",
  "X-Amz-Signature": "a".repeat(64),
}).toString();
test("Local expiry check accepts only this bucket's recently expired staging URL", () => {
  assert.equal(expiredUploadUrl(url.href, issued + 306000), url.href);
  for (const offset of [0, 304999, 1200001])
    assert.throws(() => expiredUploadUrl(url.href, issued + offset));
  for (const changed of [
    url.href.replace("/staging/", "/images/"),
    url.href.replace("https:", "http:"),
    url.href.replace("r2.cloudflarestorage.com", "example.com"),
    url.href.replace("Expires=300", "Expires=600"),
    url.href + "#fragment",
    "http://127.0.0.1/private",
  ])
    assert.throws(() => expiredUploadUrl(changed, issued + 306000));
});
