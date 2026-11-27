import { test } from "node:test";
import assert from "node:assert/strict";
import { incidentData } from "./incident-data.ts";
test("Incidencias excluyen mensajes, tokens, parámetros, contenido y trazas completas", () => {
  const event = incidentData(
    {
      message: "TOKEN_SUPER_SECRETO caption confesión",
      code: "PGRST201",
      stack:
        "Error: TOKEN_SUPER_SECRETO\n at https://shirogram.pages.dev/assets/index-abc.js:12:34",
    },
    "/u/personaje_privado?token=TOKEN_SUPER_SECRETO#secret",
  );
  assert.deepEqual(event, {
    p_route: "/profile",
    p_operation: "database",
    p_code: "PGRST201",
    p_source: "index-abc.js:12:34",
    p_kind: "handled",
  });
  assert(!JSON.stringify(event).includes("TOKEN_SUPER_SECRETO"));
});
test("No registra validaciones habituales ni credenciales dentro de códigos arbitrarios", () => {
  assert.equal(
    incidentData({ code: "23505", message: "duplicado" }, "/publish"),
    null,
  );
  assert.equal(incidentData({ message: "PNG inválido" }, "/publish"), null);
  assert.equal(
    incidentData({ context: new Response("", { status: 403 }) }, "/staff"),
    null,
  );
  assert.equal(
    incidentData(
      { code: "sb_secret_do_not_store" },
      "/auth/callback?access_token=secret",
    )?.p_code,
    "APPLICATION_ERROR",
  );
});
test("Clasifica fallos de servidor, red y render sin registrar cuerpos", () => {
  assert.equal(
    incidentData(
      { context: new Response("confesión privada", { status: 503 }) },
      "/publish",
      "image_reserve",
    )?.p_code,
    "HTTP_503",
  );
  assert.equal(
    incidentData(
      {
        message: "No se pudo guardar la imagen verificada",
        context: new Response("", { status: 400 }),
      },
      "/publish",
      "image_finalize",
    )?.p_code,
    "HTTP_400",
  );
  assert.equal(
    incidentData(
      { message: "PNG inválido", context: new Response("", { status: 400 }) },
      "/publish",
      "image_finalize",
    ),
    null,
  );
  assert.equal(
    incidentData(
      new TypeError("Failed to fetch https://secret.example/?key=x"),
      "/publish",
      "image_upload",
    )?.p_code,
    "NETWORK_FAILURE",
  );
  assert.equal(
    incidentData(new Error("datos privados"), "/other", "render")?.p_code,
    "RENDER_ERROR",
  );
});
