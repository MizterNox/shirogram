import { test } from "node:test";
import assert from "node:assert/strict";
import { requestError } from "./errors.ts";
test("Muestra el mensaje de configuración devuelto por Edge Function", async () => {
  const response = new Response(
    JSON.stringify({
      code: "STORAGE_NOT_CONFIGURED",
      error:
        "La subida de imágenes todavía no está habilitada. Inténtalo más tarde.",
    }),
    { status: 503 },
  );
  const error = await requestError({
    message: "Edge Function returned a non-2xx status code",
    context: response,
  });
  assert.equal(
    error.message,
    "La subida de imágenes todavía no está habilitada. Inténtalo más tarde.",
  );
  assert.equal(response.bodyUsed, false);
});
test("Conserva errores de red y respuestas no JSON", async () => {
  for (const context of [
    undefined,
    new Response("Bad Gateway", { status: 502 }),
    new Response(JSON.stringify({ unexpected: true }), { status: 500 }),
  ])
    assert.equal(
      (
        await requestError({
          message: "No se pudo conectar al servicio",
          context,
        })
      ).message,
      "No se pudo conectar al servicio",
    );
});
