import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hashtags,
  mentions,
  normalizeHashtag,
  isSanctionActive,
  validateImage,
  isReady,
} from "./domain.ts";
test("Hashtags Unicode", () =>
  assert.deepEqual(hashtags("Hola #Shirogane #放課後 <script> #club_2"), [
    "#Shirogane",
    "#放課後",
    "#club_2",
  ]));
test("Normalización de hashtags y menciones @usuario", () => {
  assert.equal(normalizeHashtag("  ##Shirogane! "), "shirogane");
  assert.deepEqual(
    mentions("Hola @Persona_1 y @staff_2, correo test@example.com"),
    ["persona_1", "staff_2"],
  );
});
test("Estado activo de sanciones", () => {
  const base = {
    id: "1",
    profile_id: "2",
    staff_id: "3",
    kind: "mute" as const,
    reason: "Prueba",
    created_at: "2026-12-01T00:00:00Z",
  };
  assert.equal(isSanctionActive({ ...base, expires_at: null, revoked_at: null }, 1000), true);
  assert.equal(
    isSanctionActive({ ...base, expires_at: "2026-12-03T00:00:00Z", revoked_at: null }, Date.parse("2026-12-02T00:00:00Z")),
    true,
  );
  assert.equal(
    isSanctionActive({ ...base, expires_at: "2026-12-01T12:00:00Z", revoked_at: null }, Date.parse("2026-12-02T00:00:00Z")),
    false,
  );
  assert.equal(
    isSanctionActive({ ...base, expires_at: null, revoked_at: "2026-12-02T00:00:00Z" }, Date.parse("2026-12-02T00:00:00Z")),
    false,
  );
});
test("Imágenes: formato y tamaño", () => {
  assert.ok(validateImage({ type: "image/svg+xml", size: 80 }));
  assert.ok(validateImage({ type: "image/jpeg", size: 9 * 1024 * 1024 }));
  assert.equal(validateImage({ type: "image/webp", size: 1024 }), null);
});
test("Onboarding obligatorio", () => assert.equal(isReady(null), false));
