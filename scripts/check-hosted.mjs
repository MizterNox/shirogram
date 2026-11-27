import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const local = await readFile(".env.local", "utf8").catch(() => "");
const vars = Object.fromEntries(
  local
    .split(/\r?\n/)
    .filter((s) => s.includes("="))
    .map((s) => [s.slice(0, s.indexOf("=")), s.slice(s.indexOf("=") + 1)]),
);
const base = process.env.VITE_SUPABASE_URL || vars.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY || vars.VITE_SUPABASE_ANON_KEY;
if (!base || !key)
  throw new Error("Configura las variables públicas de Supabase.");
const request = (path, options = {}) =>
  fetch(base + path, {
    ...options,
    headers: { apikey: key, ...options.headers },
    signal: AbortSignal.timeout(20000),
  });
const settings = await request("/auth/v1/settings").then((r) => r.json());
console.log(
  "OAuth configurado:",
  JSON.stringify({
    google: !!settings.external?.google,
    discord: !!settings.external?.discord,
  }),
);
for (const table of ["profiles", "posts", "reports", "moderation_log"]) {
  const r = await request("/rest/v1/" + table + "?select=*");
  assert([401, 403].includes(r.status), table + " permite acceso sin sesión");
  console.log("✓ API sin sesión bloqueada:", table);
}
for (const [name, headers, status] of [
  ["sin sesión", {}, 401],
  ["JWT inválido", { Authorization: "Bearer invalid" }, 401],
  ["origen ajeno", { Origin: "https://evil.example" }, 403],
]) {
  const r = await request("/functions/v1/media", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ action: "reserve", size: 100, mime: "image/jpeg" }),
  });
  assert.equal(r.status, status, name + ": " + (await r.text()));
  console.log("✓ Edge Function rechaza", name);
}
const preflight = await request("/functions/v1/media", {
  method: "OPTIONS",
  headers: { Origin: "http://127.0.0.1:5173" },
});
assert.equal(preflight.status, 204);
assert.equal(
  preflight.headers.get("access-control-allow-origin"),
  "http://127.0.0.1:5173",
);
console.log("✓ CORS local autorizado");
