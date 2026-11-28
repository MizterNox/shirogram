import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, sep, extname } from "node:path";
import { Image } from "imagescript";
import { expiredUploadUrl } from "./media-qa/expiry-url.mjs";
const root = resolve(
  fileURLToPath(new URL("../../../work/media-qa-build/", import.meta.url)),
);
const image = new Image(16, 16);
image.fill(0xbae6fdff);
await writeFile(resolve(root, "fixture.jpg"), await image.encodeJPEG());
let expiryChecks = 0;
createServer(async (req, res) => {
  if (!["127.0.0.1:5173", "localhost:5173"].includes(req.headers.host)) {
    res.writeHead(403);
    res.end();
    return;
  }
  const route = new URL(req.url, "http://127.0.0.1:5173").pathname;
  if (req.method === "POST" && route === "/verify-expired") {
    try {
      if (
        expiryChecks >= 2 ||
        req.headers.origin !== "http://" + req.headers.host ||
        req.headers["content-type"] !== "application/json"
      )
        throw Error("QA request rejected");
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 8192) throw Error("QA budget exceeded");
      }
      const url = expiredUploadUrl(JSON.parse(body).expiredUrl);
      expiryChecks++;
      const response = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "image/jpeg" },
        body: await readFile(resolve(root, "fixture.jpg")),
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      const text = await response.text();
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(
        JSON.stringify({
          status: response.status,
          expired: response.status === 403 && /expir/i.test(text),
        }),
      );
    } catch {
      res.writeHead(400);
      res.end("Local expiry check rejected");
    }
    return;
  }
  if (req.method !== "GET") {
    res.writeHead(405);
    res.end();
    return;
  }
  try {
    const path = resolve(root, "." + decodeURIComponent(route));
    if (path !== root && !path.startsWith(root + sep)) throw Error("path");
    const target =
      route.startsWith("/assets/") || route === "/fixture.jpg"
        ? path
        : resolve(root, "index.html");
    const bytes = await readFile(target);
    res.writeHead(200, {
      "Content-Type":
        {
          ".js": "text/javascript",
          ".html": "text/html; charset=utf-8",
          ".jpg": "image/jpeg",
        }[extname(target)] || "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    });
    res.end(bytes);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(5173, "127.0.0.1", () =>
  console.log(
    "Local media QA: http://127.0.0.1:5173 and http://localhost:5173. No request/credential logging.",
  ),
);
