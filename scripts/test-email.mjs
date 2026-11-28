import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildDigest,
  sendDigest,
} from "../supabase/functions/_shared/incident-email.ts";
const id = "11111111-1111-4111-8111-111111111111";
const incident = {
  id,
  username: "personaje_demo",
  route: "/publish",
  operation: "image_finalize",
  code: "HTTP_500",
  occurrences: 3,
  last_seen: "2026-11-28T17:00:00Z",
  kind: "handled",
};
const digest = {
  id,
  created_at: "2026-11-28T17:05:00Z",
  incidents: [incident],
};
const config = {
  enabled: true,
  apiKey: "re_unit_test_only",
  from: "onboarding@resend.dev",
  to: "owner@example.com",
};
const neverFetch = async () => {
  throw Error("Unexpected network call");
};
test("Digest includes diagnostic metadata and excludes arbitrary/private fields", () => {
  const result = buildDigest({
    ...digest,
    incidents: [
      {
        ...incident,
        note: "PRIVATE_NOTE",
        message: "RAW_ERROR",
        access_token: "SECRET_TOKEN",
        caption: "CONFESSION_TEXT",
        email: "private@example.com",
        source_ref: "PRIVATE_FILE.js:1:1",
      },
    ],
  });
  assert(result.text.includes("@personaje_demo"));
  assert(result.text.includes("HTTP_500"));
  assert(result.text.includes("https://shirogram.pages.dev/staff"));
  for (const secret of [
    "PRIVATE_NOTE",
    "RAW_ERROR",
    "SECRET_TOKEN",
    "CONFESSION_TEXT",
    "private@example.com",
    "PRIVATE_FILE",
  ])
    assert(!JSON.stringify(result).includes(secret));
});
test("Disabled and empty/test-only digests do not invoke provider", async () => {
  assert.deepEqual(
    await sendDigest({ ...config, enabled: false }, digest, neverFetch),
    { status: "disabled" },
  );
  assert.deepEqual(
    await sendDigest(config, { ...digest, incidents: [] }, neverFetch),
    { status: "empty" },
  );
  assert.deepEqual(
    await sendDigest(
      config,
      { ...digest, incidents: [{ ...incident, kind: "test" }] },
      neverFetch,
    ),
    { status: "empty" },
  );
});
test("Invalid metadata or header injection blocks transmission", async () => {
  for (const change of [
    { route: "/auth?token=SECRET" },
    { username: "personaje\nSECRET" },
    { username: "personaje\n" },
    { code: "RAW_ERROR_SECRET" },
    { occurrences: -1 },
    { last_seen: "invalid" },
  ])
    assert.equal(
      (
        await sendDigest(
          config,
          { ...digest, incidents: [{ ...incident, ...change }] },
          neverFetch,
        )
      ).code,
      "MAIL_METADATA_INVALID",
    );
  assert.equal(
    (
      await sendDigest(
        { ...config, to: "owner@example.com\r\nBcc:other@example.com" },
        digest,
        neverFetch,
      )
    ).code,
    "MAIL_CONFIG_INVALID",
  );
});
test("Final newlines in headers or IDs block transmission", async () => {
  assert.equal(
    (
      await sendDigest(
        { ...config, to: "owner@example.com\n" },
        digest,
        neverFetch,
      )
    ).code,
    "MAIL_CONFIG_INVALID",
  );
  assert.equal(
    (await sendDigest(config, { ...digest, id: id + "\n" }, neverFetch)).code,
    "MAIL_METADATA_INVALID",
  );
});
test("Digest bounds message size and labels cumulative repetitions", () => {
  const result = buildDigest({
    ...digest,
    incidents: Array.from({ length: 25 }, () => incident),
  });
  assert.equal((result.text.match(/Referencia:/g) || []).length, 20);
  assert(result.text.includes("Otras 5"));
  assert(result.text.includes("acumuladas"));
  assert.throws(() =>
    buildDigest({
      ...digest,
      incidents: Array.from({ length: 101 }, () => incident),
    }),
  );
});
test("Provider request is text-only, fixed destination and stable idempotency key", async () => {
  let sent;
  const result = await sendDigest(config, digest, async (url, init) => {
    sent = { url, init };
    return Response.json({ id });
  });
  assert.deepEqual(result, { status: "accepted", providerId: id });
  assert.equal(sent.url, "https://api.resend.com/emails");
  assert.equal(sent.init.redirect, "error");
  assert.equal(
    sent.init.headers["Idempotency-Key"],
    "shirogram-incidents/" + id,
  );
  const payload = JSON.parse(sent.init.body);
  assert.deepEqual(payload.to, ["owner@example.com"]);
  assert.equal(payload.html, undefined);
  assert.equal(payload.attachments, undefined);
});
test("Failures return safe codes and distinguish retryable responses", async () => {
  for (const status of [400, 401, 403, 409, 429, 500, 503]) {
    const result = await sendDigest(
      config,
      digest,
      async () => new Response("PROVIDER_SECRET_RAW_ERROR", { status }),
    );
    assert.equal(result.code, "MAIL_HTTP_" + status);
    assert.equal(result.retryable, status === 429 || status >= 500);
    assert(!JSON.stringify(result).includes("SECRET"));
  }
  const failed = await sendDigest(config, digest, async () => {
    throw Error("SECRET_NETWORK_DETAILS");
  });
  assert.deepEqual(failed, {
    status: "failed",
    retryable: true,
    code: "MAIL_TRANSPORT_FAILURE",
  });
  assert.equal(
    (
      await sendDigest(config, digest, async () =>
        Response.json({ id: "INVALID_SECRET" }),
      )
    ).code,
    "MAIL_RESPONSE_INVALID",
  );
});
