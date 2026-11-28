import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const base = new URL(process.argv[2]);
const original = new URL(process.argv[3]);
assert.equal(base.protocol, "https:");
assert.equal(original.protocol, "https:");
assert.match(original.pathname, /^\/images\/[0-9a-f-]{36}\.jpg$/);
const url = new URL(original.pathname, base);
const request = (target, init = {}) =>
  fetch(target, {
    ...init,
    headers: {
      "User-Agent": "Shirogram-image-validation/1.0",
      ...init.headers,
    },
    signal: AbortSignal.timeout(20000),
    redirect: "error",
  });
const image = await request(url);
assert.equal(image.status, 200);
assert.equal(image.headers.get("content-type"), "image/jpeg");
assert.equal(image.headers.get("x-content-type-options"), "nosniff");
assert.equal(image.headers.get("access-control-allow-origin"), "*");
assert.equal(image.headers.get("cache-control"), "public, max-age=300");
const bytes = Buffer.from(await image.arrayBuffer());
assert.equal(bytes.readUInt16BE(0), 0xffd8);
const previous = await request(original);
assert.equal(previous.status, 200);
const previousBytes = Buffer.from(await previous.arrayBuffer());
const hash = (data) => createHash("sha256").update(data).digest("hex");
assert.equal(hash(bytes), hash(previousBytes));
console.log("✓ JPEG servido sin cambios respecto al objeto R2 existente");
const head = await request(url, { method: "HEAD" });
assert.equal(head.status, 200);
assert.equal(Number(head.headers.get("content-length")), bytes.length);
assert.equal((await head.arrayBuffer()).byteLength, 0);
const conditional = await request(url, {
  headers: { "If-None-Match": image.headers.get("etag") },
});
assert.equal(conditional.status, 304);
console.log("✓ HEAD y ETag/304");
for (const path of [
  "/",
  "/staging/probe.jpg",
  "/images/00000000-0000-0000-0000-000000000000.jpg",
]) {
  const response = await request(new URL(path, base));
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cache-control"), "no-store");
  await response.arrayBuffer();
}
const missing = new URL(
  "/images/00000000-0000-0000-0000-000000000000.jpg",
  base,
);
for (const method of ["POST", "PUT", "DELETE"]) {
  const response = await request(missing, { method });
  assert.equal(response.status, 405);
  await response.arrayBuffer();
}
assert.equal((await request(missing, { method: "OPTIONS" })).status, 204);
console.log(
  "✓ Listado, staging, ausentes y escrituras bloqueados; preflight aprobado",
);
console.log(
  JSON.stringify({
    origin: base.origin,
    imageBytes: bytes.length,
    sha256: hash(bytes),
  }),
);
