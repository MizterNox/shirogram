import { createClient } from "npm:@supabase/supabase-js@2.119.2";
import { sendDigest, type Digest, type MailConfig } from "../_shared/incident-email.ts";

const env = (name: string) => Deno.env.get(name) || "";

const admin = () =>
  createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });

const cors = (origin: string) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  Vary: "Origin",
});

function readMailConfig(): MailConfig {
  return {
    enabled: env("INCIDENT_MAIL_ENABLED").toLowerCase() === "true",
    apiKey: env("RESEND_API_KEY").trim(),
    from: (env("INCIDENT_MAIL_FROM") || "onboarding@resend.dev").trim(),
    to: (env("INCIDENT_MAIL_TO") || "jaredvalerio2006@gmail.com").trim(),
  };
}

async function rpc(name: string, args: Record<string, unknown> = {}) {
  const { data, error } = await admin().rpc(name, args);
  if (error) throw new Error(error.message);
  return data;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") || "";
  const allowed = (
    env("ALLOWED_ORIGINS") ||
    "http://localhost:5173,http://127.0.0.1:5173,http://127.0.0.1:4173,https://shirogram.pages.dev"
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
    const config = readMailConfig();

    // 1. Envío programado por pg_cron con ticket de un solo uso
    if (body.action === "dispatch") {
      const authorization = req.headers.get("Authorization") || "";
      const token = authorization.startsWith("Bearer ")
        ? authorization.slice(7)
        : "";
      if (
        !/^[a-f0-9]{64}$/.test(token) ||
        !(await rpc("incident_mail_authorize", { p_token: token }))
      ) {
        return json({ error: "No autorizado" }, 401);
      }

      if (!config.enabled) return json({ status: "disabled" });

      const digest = (await rpc("incident_mail_claim")) as Digest | null;
      if (!digest) return json({ status: "empty" });

      const res = await sendDigest(config, digest, fetch);
      if (res.status === "accepted") {
        await rpc("incident_mail_finish", {
          p_digest: digest.id,
          p_status: "sent",
          p_provider_id: res.providerId,
        });
        return json({ status: "accepted", providerId: res.providerId });
      }
      if (res.status === "failed") {
        await rpc("incident_mail_finish", {
          p_digest: digest.id,
          p_status: "failed",
          p_error: res.code,
          p_retryable: res.retryable,
        });
        return json({ status: "failed", code: res.code }, 502);
      }
      return json({ status: res.status });
    }

    // 2. Envío de prueba simulado (exclusivo para staff autenticado)
    if (body.action === "test") {
      const authorization = req.headers.get("Authorization") || "";
      if (!authorization.startsWith("Bearer "))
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
      const [{ data: staff }, { data: ready }] = await Promise.all([
        client.rpc("is_staff"),
        client.rpc("is_ready"),
      ]);
      if (!staff || !ready) return json({ error: "Solo staff" }, 403);

      const nowIso = new Date().toISOString();
      const sample: Digest = {
        id: crypto.randomUUID(),
        created_at: nowIso,
        incidents: [
          {
            id: crypto.randomUUID(),
            username: "staff_prueba",
            route: "/staff",
            operation: "database",
            code: "NETWORK_FAILURE",
            occurrences: 1,
            last_seen: nowIso,
            kind: "handled",
          },
        ],
      };

      const res = await sendDigest(config, sample, fetch);
      if (res.status === "disabled")
        return json({
          status: "disabled",
          error: "Configura INCIDENT_MAIL_ENABLED=true y RESEND_API_KEY en Supabase.",
        });
      if (res.status === "failed")
        return json({ status: "failed", code: res.code }, 502);
      return json(res);
    }

    return json({ error: "Acción inválida" }, 400);
  } catch {
    return json({ error: "No se pudo procesar el correo de incidencias" }, 500);
  }
});
