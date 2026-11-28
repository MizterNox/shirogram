import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";

if (!process.argv.includes("--run")) {
  console.log("Usage: node scripts/check-public-beta.mjs --run");
  console.log(
    "Live beta check: 6 access checks + 12 image GETs, concurrency <= 2, image budget <= 2 MiB. Stops on failure. No account, post or image is created.",
  );
  process.exit(0);
}

const api = "https://hfizymxlkyanxuhezpta.supabase.co";
const key = "sb_publishable_bz12YgjUZgdDUXEvfozjzg_yJVTpWnf";
const mediaOrigin = "https://shirogram-media.jaredvalerio2006.workers.dev";
const image = mediaOrigin + "/images/2f21146d-e45b-45e7-9e69-95774bb774c0.jpg";
const site = "https://shirogram.pages.dev";
const samples = 12;
const concurrency = 2;
const report = {
  startedAt: new Date().toISOString(),
  requests: 0,
  checks: [],
  images: { samples, concurrency, downloadedBytes: 0, maxTotalBytes: 2097152 },
  limitation:
    "Client network timings from one location; not a load test or user-capacity estimate.",
};

async function request(url, init = {}) {
  report.requests++;
  return fetch(url, {
    ...init,
    headers: {
      "User-Agent": "Shirogram-bounded-beta-check/1.0",
      ...init.headers,
    },
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
}
async function readBounded(response, limit) {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  let total = 0;
  const chunks = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > limit) {
        await reader.cancel();
        throw new Error("Response exceeded check budget");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
}
async function rejected(name, path, body, statuses, headers = {}) {
  const response = await request(api + path, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  await readBounded(response, 16384);
  assert(
    statuses.includes(response.status),
    name + ": unexpected HTTP " + response.status,
  );
  report.checks.push({ name, status: response.status, passed: true });
  console.log("✓", name, "HTTP", response.status);
}

try {
  await rejected(
    "finalize without session",
    "/functions/v1/media",
    { action: "finalize", id: "00000000-0000-0000-0000-000000000000" },
    [401],
  );
  await rejected(
    "cleanup without authorization",
    "/functions/v1/media",
    { action: "cleanup" },
    [401],
  );
  await rejected(
    "cleanup with fabricated ticket",
    "/functions/v1/media",
    { action: "cleanup" },
    [401],
    { Authorization: "Bearer " + "0".repeat(64) },
  );
  await rejected(
    "foreign origin",
    "/functions/v1/media",
    { action: "reserve", size: 100, mime: "image/jpeg" },
    [403],
    { Origin: "https://untrusted.example" },
  );
  await rejected(
    "private confession author without session",
    "/rest/v1/rpc/staff_author",
    { p_post: "00000000-0000-0000-0000-000000000000" },
    [401, 403],
  );
  const preflight = await request(api + "/functions/v1/media", {
    method: "OPTIONS",
    headers: { Origin: site, "Access-Control-Request-Method": "POST" },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("access-control-allow-origin"), site);
  report.checks.push({
    name: "Pages CORS preflight",
    status: 204,
    passed: true,
  });
  console.log("✓ Pages CORS preflight HTTP 204");

  const timings = [];
  const started = performance.now();
  // Fixed, small rounds; never retry or raise concurrency after failures.
  for (let round = 0; round < samples / concurrency; round++) {
    const results = await Promise.allSettled(
      Array.from({ length: concurrency }, async () => {
        const start = performance.now();
        const response = await request(image);
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("content-type"), "image/jpeg");
        const bytes = await readBounded(
          response,
          Math.floor(report.images.maxTotalBytes / samples),
        );
        assert.equal(bytes.readUInt16BE(0), 0xffd8);
        report.images.downloadedBytes += bytes.length;
        return performance.now() - start;
      }),
    );
    for (const result of results) {
      if (result.status === "rejected") throw result.reason;
      timings.push(result.value);
    }
    if (round + 1 < samples / concurrency)
      await new Promise((resolve) => setTimeout(resolve, 500));
  }
  timings.sort((a, b) => a - b);
  const ms = (value) => Math.round(value);
  report.images.timingsMs = {
    min: ms(timings[0]),
    median: ms((timings[5] + timings[6]) / 2),
    p95: ms(timings[Math.ceil(timings.length * 0.95) - 1]),
    max: ms(timings.at(-1)),
    totalIncludingPauses: ms(performance.now() - started),
  };
  report.passed = true;
  console.log(
    "✓ 12/12 image reads; max 2 concurrent",
    JSON.stringify(report.images),
  );
} catch (error) {
  report.passed = false;
  // Never include response bodies, credentials, signed URLs or user content.
  report.failure =
    error instanceof assert.AssertionError
      ? "unexpected response"
      : "request or budget failure";
  process.exitCode = 1;
  console.error("Beta check stopped:", report.failure);
} finally {
  report.finishedAt = new Date().toISOString();
  const dir = new URL("../../../work/phase2-checks/", import.meta.url);
  await mkdir(dir, { recursive: true });
  const name =
    "public-beta-" + report.startedAt.replace(/[^0-9]/g, "") + ".json";
  await writeFile(new URL(name, dir), JSON.stringify(report, null, 2) + "\n");
  console.log("Report:", new URL(name, dir).pathname);
}
