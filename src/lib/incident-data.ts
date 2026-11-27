export type IncidentOperation =
  | "database"
  | "image_reserve"
  | "image_upload"
  | "image_finalize"
  | "render"
  | "unhandled"
  | "qa_test";
// Only structured diagnostic metadata leaves the browser. Never raw messages,
// request/response bodies, URLs, query strings, cookies or original stack traces.
export function incidentData(
  error: unknown,
  pathname: string,
  operation: IncidentOperation = "database",
) {
  const value =
    error && typeof error === "object"
      ? (error as {
          message?: unknown;
          code?: unknown;
          context?: unknown;
          stack?: unknown;
        })
      : {};
  const message = typeof value.message === "string" ? value.message : "";
  const status =
    typeof Response !== "undefined" && value.context instanceof Response
      ? value.context.status
      : undefined;
  if (status && [401, 403, 409, 422].includes(status)) return null;
  if (["23505", "23514", "22P02", "P0001"].includes(String(value.code)))
    return null;
  if (
    /^(PNG inválido|JPEG|WebP|Máximo 12|Formato o tamaño|La imagen|Imagen no autorizada|El tamaño no coincide|Completa|Actualiza la página|Solo staff)/i.test(
      message,
    )
  )
    return null;
  const rawCode = typeof value.code === "string" ? value.code : "";
  const code = /^(PGRST\d{3}|\d[\dA-Z]{4}|QA_TEST)$/.test(rawCode)
    ? rawCode
    : status
      ? "HTTP_" + status
      : operation === "render"
        ? "RENDER_ERROR"
        : operation === "unhandled"
          ? "UNHANDLED_ERROR"
          : /fetch|network|timeout|conexión/i.test(message)
            ? "NETWORK_FAILURE"
            : "APPLICATION_ERROR";
  const path = pathname.split(/[?#]/)[0];
  const route = path.startsWith("/u/")
    ? "/profile"
    : path.startsWith("/auth/")
      ? "/auth"
      : ["/", "/explore", "/publish", "/activity", "/staff"].includes(path)
        ? path
        : "/other";
  const frame =
    typeof value.stack === "string"
      ? value.stack.match(
          /\/(?:assets|src(?:\/[^\s():]+)*)\/([a-zA-Z0-9_.-]{1,90}\.(?:js|tsx?|jsx)):(\d{1,7}):(\d{1,7})/,
        )
      : null;
  return {
    p_route: route,
    p_operation: operation,
    p_code: code,
    p_source: frame ? frame[1] + ":" + frame[2] + ":" + frame[3] : "",
    p_kind:
      operation === "qa_test"
        ? "test"
        : operation === "render"
          ? "render"
          : operation === "unhandled"
            ? "unhandled"
            : "handled",
  };
}
export function incidentSummary(code: string) {
  if (code === "QA_TEST") return "Prueba técnica del sistema de incidencias.";
  if (code === "NETWORK_FAILURE")
    return "No se pudo completar la comunicación con el servidor.";
  if (code === "PGRST201")
    return "La API encontró una relación de datos ambigua.";
  if (code.startsWith("HTTP_5"))
    return "Un servicio del servidor respondió con un error.";
  if (code === "RENDER_ERROR")
    return "Una pantalla encontró un fallo al mostrarse.";
  if (code === "UNHANDLED_ERROR")
    return "Se detectó un error no controlado de la aplicación.";
  return "Una operación de la aplicación no pudo completarse. Revisa el código, la pantalla y la hora.";
}
