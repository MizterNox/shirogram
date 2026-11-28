// Pure module: no environment reads, logging, scheduler or side effects on import.
type Incident = {
  id: string;
  username: string;
  route: string;
  operation: string;
  code: string;
  occurrences: number;
  last_seen: string;
  kind: string;
};
export type Digest = { id: string; created_at: string; incidents: Incident[] };
export type MailConfig = {
  enabled: boolean;
  apiKey: string;
  from: string;
  to: string;
};
export type MailResult =
  | { status: "disabled" | "empty" }
  | { status: "accepted"; providerId: string }
  | { status: "failed"; retryable: boolean; code: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function singleLine(value: unknown): value is string {
  return typeof value === "string" && !/[\r\n\u0000]/.test(value);
}
function isUuid(value: unknown): value is string {
  return singleLine(value) && value.length === 36 && uuid.test(value);
}
const routes = new Set([
  "/",
  "/explore",
  "/publish",
  "/activity",
  "/profile",
  "/staff",
  "/auth",
  "/other",
]);
const operations = new Set([
  "database",
  "image_reserve",
  "image_upload",
  "image_finalize",
  "render",
  "unhandled",
]);
const codePattern =
  /^(PGRST[0-9]{3}|[0-9][0-9A-Z]{4}|HTTP_[45][0-9]{2}|NETWORK_FAILURE|RENDER_ERROR|UNHANDLED_ERROR|APPLICATION_ERROR)$/;
const address =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}$/;
function validDate(value: string) {
  return (
    typeof value === "string" &&
    singleLine(value) &&
    value.length <= 40 &&
    /^\d{4}-\d{2}-\d{2}T/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}
export function buildDigest(digest: Digest) {
  if (
    !isUuid(digest.id) ||
    !validDate(digest.created_at) ||
    !Array.isArray(digest.incidents) ||
    digest.incidents.length > 100
  )
    throw Error("Invalid digest metadata");
  const incidents = digest.incidents.filter((item) => item.kind !== "test");
  for (const item of incidents) {
    if (
      !isUuid(item.id) ||
      !singleLine(item.username) ||
      !/^[a-z0-9_]{3,24}$/.test(item.username) ||
      !routes.has(item.route) ||
      !operations.has(item.operation) ||
      !singleLine(item.code) ||
      !codePattern.test(item.code) ||
      !["handled", "render", "unhandled"].includes(item.kind) ||
      !Number.isInteger(item.occurrences) ||
      item.occurrences < 1 ||
      item.occurrences > 2147483647 ||
      !validDate(item.last_seen)
    )
      throw Error("Invalid incident metadata");
  }
  if (!incidents.length) return null;
  const text = [
    "SHIROGRAM · Resumen de incidencias técnicas",
    "Preparado: " + new Date(digest.created_at).toISOString(),
    "Incidencias incluidas: " + incidents.length,
    "Repeticiones: acumuladas por incidencia, no solo durante esta hora.",
    "",
    ...incidents
      .slice(0, 20)
      .map((item) =>
        [
          "Referencia: " + item.id,
          "Personaje: @" + item.username,
          "Sección: " + item.route,
          "Operación: " + item.operation,
          "Código: " + item.code,
          "Repeticiones acumuladas: " + item.occurrences,
          "Última aparición: " + new Date(item.last_seen).toISOString(),
          "",
        ].join("\n"),
      ),
    ...(incidents.length > 20
      ? [
          "Otras " +
            (incidents.length - 20) +
            " incidencias disponibles en el panel.",
        ]
      : []),
    "Revisar y gestionar: https://shirogram.pages.dev/staff",
    "Las incidencias de prueba no se incluyen en este resumen.",
  ].join("\n");
  return {
    subject:
      "SHIROGRAM · " +
      incidents.length +
      (incidents.length === 1
        ? " incidencia para revisar"
        : " incidencias para revisar"),
    text,
  };
}

export async function sendDigest(
  config: MailConfig,
  digest: Digest,
  fetcher: typeof fetch,
): Promise<MailResult> {
  if (!config.enabled) return { status: "disabled" };
  if (
    !singleLine(config.from) ||
    config.from.length > 254 ||
    !address.test(config.from) ||
    !singleLine(config.to) ||
    config.to.length > 254 ||
    !address.test(config.to) ||
    !singleLine(config.apiKey) ||
    !/^re_[A-Za-z0-9_-]{8,}$/.test(config.apiKey)
  )
    return { status: "failed", retryable: false, code: "MAIL_CONFIG_INVALID" };
  let message: ReturnType<typeof buildDigest>;
  try {
    message = buildDigest(digest);
  } catch {
    return {
      status: "failed",
      retryable: false,
      code: "MAIL_METADATA_INVALID",
    };
  }
  if (!message) return { status: "empty" };
  try {
    const response = await fetcher("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: "Bearer " + config.apiKey,
        "Content-Type": "application/json",
        "Idempotency-Key": "shirogram-incidents/" + digest.id,
      },
      body: JSON.stringify({
        from: "SHIROGRAM <" + config.from + ">",
        to: [config.to],
        ...message,
      }),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return {
        status: "failed",
        retryable: response.status === 429 || response.status >= 500,
        code: "MAIL_HTTP_" + response.status,
      };
    }
    const result = await response.json();
    if (!isUuid(result.id))
      return {
        status: "failed",
        retryable: true,
        code: "MAIL_RESPONSE_INVALID",
      };
    // Accepted by provider; this does not establish delivery to an inbox.
    return { status: "accepted", providerId: result.id };
  } catch {
    return {
      status: "failed",
      retryable: true,
      code: "MAIL_TRANSPORT_FAILURE",
    };
  }
}
