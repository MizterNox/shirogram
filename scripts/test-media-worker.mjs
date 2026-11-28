import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../cloudflare/media-worker/index.ts";
const path = "/images/11111111-1111-4111-8111-111111111111.jpg";
function bucket() {
  const calls = [];
  return {
    calls,
    env: {
      MEDIA_BUCKET: {
        async get(key) {
          calls.push(["get", key]);
          return {
            size: 3,
            httpEtag: '"jpeg-etag"',
            body: new ReadableStream({
              start(controller) {
                controller.enqueue(new Uint8Array([255, 216, 255]));
                controller.close();
              },
            }),
          };
        },
        async head(key) {
          calls.push(["head", key]);
          return { size: 3, httpEtag: '"jpeg-etag"' };
        },
      },
    },
  };
}
const request = (route = path, init = {}) =>
  new Request("https://media.example" + route, init);
test("Only verified-image paths are readable; no staging, listing or traversal", async () => {
  const { env, calls } = bucket();
  for (const route of [
    "/",
    "/staging/secret.jpg",
    "/images/",
    "/images/no-id.jpg",
    "/images/%2e%2e/staging/secret.jpg",
    path + ".html",
  ])
    assert.equal((await worker.fetch(request(route), env)).status, 404);
  assert.equal(calls.length, 0);
});
test("GET streams JPEG with bounded cache, CORS and no sniffing", async () => {
  const { env, calls } = bucket();
  const response = await worker.fetch(request(), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Content-Type"), "image/jpeg");
  assert.equal(response.headers.get("Cache-Control"), "public, max-age=300");
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.deepEqual(
    [...new Uint8Array(await response.arrayBuffer())],
    [255, 216, 255],
  );
  assert.deepEqual(calls, [["get", path.slice(1)]]);
});
test("HEAD reads metadata only; conditional requests return 304", async () => {
  const { env, calls } = bucket();
  const head = await worker.fetch(request(path, { method: "HEAD" }), env);
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  assert.equal(head.headers.get("Content-Length"), "3");
  assert.deepEqual(calls, [["head", path.slice(1)]]);
  for (const tag of ['"jpeg-etag"', 'W/"jpeg-etag"', "*"]) {
    const response = await worker.fetch(
      request(path, { headers: { "If-None-Match": tag } }),
      env,
    );
    assert.equal(response.status, 304);
    assert.equal(await response.text(), "");
    assert.equal(response.headers.get("Content-Length"), null);
  }
});
test("Public HTTP cannot upload, delete or list; OPTIONS does not read R2", async () => {
  const { env, calls } = bucket();
  for (const method of ["PUT", "POST", "DELETE", "PATCH"])
    assert.equal(
      (await worker.fetch(request(path, { method }), env)).status,
      405,
    );
  assert.equal(
    (await worker.fetch(request(path, { method: "OPTIONS" }), env)).status,
    204,
  );
  assert.equal(calls.length, 0);
});
test("Missing images and backend failures are not cached or exposed", async () => {
  const absent = await worker.fetch(request(), {
    MEDIA_BUCKET: { get: async () => null },
  });
  assert.equal(absent.status, 404);
  assert.equal(absent.headers.get("Cache-Control"), "no-store");
  const error = await worker.fetch(request(), {
    MEDIA_BUCKET: {
      get: async () => {
        throw Error("PRIVATE_BUCKET_SECRET");
      },
    },
  });
  assert.equal(error.status, 503);
  assert(!(await error.text()).includes("PRIVATE_BUCKET_SECRET"));
  assert.equal((await worker.fetch(request(), {})).status, 503);
});
