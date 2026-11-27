import { storageConfigured, STORAGE_UNAVAILABLE } from "./config.ts";
import { createClient } from "npm:@supabase/supabase-js@2.119.2";
import { AwsClient } from "npm:aws4fetch@1.0.20";
import { Image } from "npm:imagescript@4.0.1";
import { sanitizeImage } from "./image.ts";
const env = (name: string) => {
  const v = Deno.env.get(name);
  if (!v) throw new Error("Falta configurar " + name);
  return v;
};
const admin = () =>
  createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });
const r2 = () =>
  new AwsClient({
    accessKeyId: env("R2_ACCESS_KEY_ID"),
    secretAccessKey: env("R2_SECRET_ACCESS_KEY"),
    service: "s3",
    region: "auto",
  });
const objectUrl = (key: string) =>
  "https://" +
  env("R2_ACCOUNT_ID") +
  ".r2.cloudflarestorage.com/" +
  env("R2_BUCKET") +
  "/" +
  key;
const cors = (origin: string) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  Vary: "Origin",
});
async function rpc(name: string, args: Record<string, unknown> = {}) {
  const { data, error } = await admin().rpc(name, args);
  if (error) throw new Error(error.message);
  return data;
}
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") || "";
  const allowed = (
    Deno.env.get("ALLOWED_ORIGINS") ||
    "http://localhost:5173,http://127.0.0.1:5173,http://127.0.0.1:4173"
  )
    .split(",")
    .map((s) => s.trim());
  const headers = cors(origin);
  if (origin && !allowed.includes(origin))
    return new Response("Origen no autorizado", { status: 403 });
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers });
  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: {
        ...headers,
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  try {
    const body = await req.json();
    if (body.action === "cleanup") {
      const authorization = req.headers.get("Authorization") || "";
      const token = authorization.startsWith("Bearer ")
        ? authorization.slice(7)
        : "";
      if (
        !/^[a-f0-9]{64}$/.test(token) ||
        !(await rpc("media_cleanup_authorize", { p_token: token }))
      )
        return json({ error: "No autorizado" }, 401);
      if (!storageConfigured((key) => Deno.env.get(key)))
        return json(
          { code: "STORAGE_NOT_CONFIGURED", error: STORAGE_UNAVAILABLE },
          503,
        );
      const rows = await rpc("media_cleanup_list");
      let removed = 0;
      for (const row of rows) {
        // Finalize may have stored the JPEG before its database update failed.
        for (const key of [
          row.staging_key,
          row.final_key || "images/" + row.id + ".jpg",
        ].filter(Boolean)) {
          const response = await r2().fetch(objectUrl(key), {
            method: "DELETE",
          });
          if (!response.ok && response.status !== 404)
            throw new Error("No se pudo limpiar R2");
        }
        await rpc("media_cleanup_done", { p_id: row.id });
        removed++;
      }
      return json({ removed });
    }
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer "))
      return json({ error: "Inicia sesión" }, 401);
    const {
      data: { user },
      error,
    } = await admin().auth.getUser(authorization.slice(7));
    if (error || !user) return json({ error: "Sesión inválida" }, 401);
    const client = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false },
    });
    const { data: ready, error: readyError } = await client.rpc("is_ready");
    if (readyError || !ready)
      return json({ error: "Completa el onboarding" }, 403);
    const { data: profile, error: profileError } =
      await client.rpc("my_profile_id");
    if (profileError || !profile)
      return json({ error: "Perfil no encontrado" }, 403);
    if (
      ["reserve", "finalize"].includes(body.action) &&
      !storageConfigured((key) => Deno.env.get(key))
    )
      return json(
        { code: "STORAGE_NOT_CONFIGURED", error: STORAGE_UNAVAILABLE },
        503,
      );
    if (body.action === "reserve") {
      if (
        !Number.isInteger(body.size) ||
        body.size < 1 ||
        body.size > 8388608 ||
        !["image/jpeg", "image/png", "image/webp"].includes(body.mime)
      )
        return json({ error: "Formato o tamaño inválido" }, 400);
      const m = await rpc("media_reserve", {
        p_profile: profile,
        p_size: body.size,
        p_mime: body.mime,
      });
      const signed = await r2().sign(
        objectUrl(m.staging_key) + "?X-Amz-Expires=300",
        {
          method: "PUT",
          headers: { "Content-Type": body.mime },
          aws: { signQuery: true },
        },
      );
      return json({ id: m.id, upload_url: signed.url });
    }
    if (body.action === "finalize") {
      if (typeof body.id !== "string")
        return json({ error: "Imagen inválida" }, 400);
      const m = await rpc("media_get", { p_id: body.id, p_profile: profile });
      if (!m) return json({ error: "Imagen no autorizada" }, 403);
      if (m.status === "ready") return json({ id: m.id });
      const response = await r2().fetch(objectUrl(m.staging_key));
      if (!response.ok)
        return json({ error: "La imagen todavía no está subida" }, 400);
      const reader = response.body!.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > 8388608 || total > m.size_bytes) {
          await reader.cancel();
          return json({ error: "La imagen supera el límite" }, 400);
        }
        chunks.push(value);
      }
      if (total !== m.size_bytes)
        return json({ error: "El tamaño no coincide" }, 400);
      const bytes = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.length;
      }
      const clean = await sanitizeImage(bytes, m.mime, Image);
      const key = "images/" + m.id + ".jpg";
      const stored = await r2().fetch(objectUrl(key), {
        method: "PUT",
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "public,max-age=31536000,immutable",
        },
        body: clean,
      });
      if (!stored.ok)
        throw new Error("No se pudo guardar la imagen verificada");
      await rpc("media_ready", {
        p_id: m.id,
        p_profile: profile,
        p_key: key,
        p_url: env("R2_PUBLIC_URL").replace(/\/$/, "") + "/" + key,
      });
      await r2().fetch(objectUrl(m.staging_key), { method: "DELETE" });
      return json({ id: m.id });
    }
    return json({ error: "Acción inválida" }, 400);
  } catch (e) {
    console.error("media:", e instanceof Error ? e.message : "error");
    return json(
      {
        error: e instanceof Error ? e.message : "No se pudo procesar la imagen",
      },
      400,
    );
  }
});
