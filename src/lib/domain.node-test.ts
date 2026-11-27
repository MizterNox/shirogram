import { test } from "node:test";
import assert from "node:assert/strict";
import { hashtags, validateImage, isReady } from "./domain.ts";
test("Hashtags Unicode", () =>
  assert.deepEqual(hashtags("Hola #Shirogane #放課後 <script> #club_2"), [
    "#Shirogane",
    "#放課後",
    "#club_2",
  ]));
test("Imágenes: formato y tamaño", () => {
  assert.ok(validateImage({ type: "image/svg+xml", size: 80 }));
  assert.ok(validateImage({ type: "image/jpeg", size: 9 * 1024 * 1024 }));
  assert.equal(validateImage({ type: "image/webp", size: 1024 }), null);
});
test("Onboarding obligatorio", () => assert.equal(isReady(null), false));
