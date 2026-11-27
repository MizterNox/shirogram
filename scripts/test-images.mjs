import { test } from "node:test";
import assert from "node:assert/strict";
import { Image } from "imagescript";
import {
  sanitizeImage,
  dimensions,
} from "../supabase/functions/media/image.ts";
for (const format of ["jpeg", "png", "webp"])
  test(
    "Imagen " + format + ": verifica y convierte a JPEG sin datos adjuntos",
    async () => {
      const image = new Image(24, 16);
      image.fill(0xbaa6fdff);
      const encoded =
        format === "jpeg"
          ? await image.encodeJPEG()
          : format === "png"
            ? await image.encodePNG()
            : await image.encodeWebP();
      const input = new Uint8Array([
        ...encoded,
        ...new TextEncoder().encode("PRIVATE_CHARACTER_ID"),
      ]);
      const output = await sanitizeImage(input, "image/" + format, Image);
      assert.equal(
        new TextDecoder().decode(output).includes("PRIVATE_CHARACTER_ID"),
        false,
      );
      assert.deepEqual(dimensions(output, "image/jpeg"), [24, 16]);
      assert.deepEqual(dimensions(encoded, "image/" + format), [24, 16]);
    },
  );
test("Rechaza archivos falsificados", async () => {
  await assert.rejects(() =>
    sanitizeImage(new Uint8Array(32), "image/jpeg", Image),
  );
  await assert.rejects(() =>
    sanitizeImage(new Uint8Array(32), "image/png", Image),
  );
});
test("Rechaza dimensiones excesivas antes de decodificar", async () => {
  const image = new Image(8, 8);
  const bytes = await image.encodePNG();
  new DataView(bytes.buffer, bytes.byteOffset).setUint32(16, 900000);
  await assert.rejects(
    () => sanitizeImage(bytes, "image/png", Image),
    /12 megapíxeles/,
  );
});
test("Foto de 12 megapíxeles: reduce a 2048 px conservando proporción", async () => {
  const image = new Image(4000, 3000);
  image.fill(0xbaa6fdff);
  const encoded = await image.encodeJPEG();
  const output = await sanitizeImage(encoded, "image/jpeg", Image);
  assert.deepEqual(dimensions(output, "image/jpeg"), [2048, 1536]);
  assert(output.length < encoded.length);
});
