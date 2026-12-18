import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hashtags,
  mentions,
  normalizeHashtag,
  isSanctionActive,
  storyTimeLeft,
  canEditNews,
  canManageGroups,
  canManagePost,
  getPostImages,
  postSharePath,
  newsArticlePath,
  formatEventCountdown,
  detectTokenTrigger,
  applyTokenSuggestion,
  isConversationUnread,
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
test("Tiempo restante de historias 24h", () => {
  const now = Date.parse("2026-12-02T12:00:00Z");
  assert.equal(storyTimeLeft("2026-12-02T11:59:00Z", now), "Expirada");
  assert.equal(storyTimeLeft("2026-12-02T12:30:00Z", now), "30 min restantes");
  assert.equal(storyTimeLeft("2026-12-02T17:00:00Z", now), "5 h restantes");
});
test("Permiso editorial de Shirogane News", () => {
  const base = {
    id: "1",
    username: "ana",
    full_name: "Ana",
    avatar_url: null,
    bio: "",
    character_age: 17,
    grade_course: "2-A",
    club: "",
    gang: null,
    is_verified: false,
    is_featured: false,
    accepted_ic_rules: true,
    rules_version: "2026-11-v2",
  };
  assert.equal(canEditNews({ ...base, role: "student", is_news_editor: false }), false);
  assert.equal(canEditNews({ ...base, role: "student", is_news_editor: true }), true);
  assert.equal(canEditNews({ ...base, role: "official" }), true);
  assert.equal(canEditNews({ ...base, role: "staff" }), true);
  assert.equal(canManageGroups({ ...base, role: "student" }), false);
  assert.equal(canManageGroups({ ...base, role: "official" }), true);
  assert.equal(canManageGroups({ ...base, role: "staff" }), true);
});
test("Ruta de artículo de News y cuenta regresiva de eventos IC", () => {
  assert.equal(newsArticlePath("art-99"), "/news/art-99");
  const now = Date.parse("2026-12-17T12:00:00Z");
  assert.equal(formatEventCountdown("2026-12-17T11:00:00Z", now), "Finalizado");
  assert.equal(formatEventCountdown("2026-12-17T12:45:00Z", now), "En 45 min");
  assert.equal(formatEventCountdown("2026-12-17T18:00:00Z", now), "En 6 h");
  assert.equal(formatEventCountdown("2026-12-18T14:00:00Z", now), "Mañana");
  assert.equal(formatEventCountdown("2026-12-21T12:00:00Z", now), "En 4 días");
});
test("Enlace directo y permisos de gestión propia de publicación", () => {
  assert.equal(postSharePath("abc-123"), "/p/abc-123");
  assert.equal(
    canManagePost({ profile_id: "p1", is_anonymous: false }, { id: "p1" }),
    true,
  );
  assert.equal(
    canManagePost({ profile_id: "p1", is_anonymous: false }, { id: "p2" }),
    false,
  );
  assert.equal(
    canManagePost({ profile_id: null, is_anonymous: true }, { id: "p1" }),
    false,
  );
  assert.deepEqual(
    getPostImages({
      image_url: "https://a.test/1.jpg",
      post_media: [
        { id: "2", image_url: "https://a.test/2.jpg", position: 1 },
        { id: "1", image_url: "https://a.test/1.jpg", position: 0 },
      ],
    }),
    ["https://a.test/1.jpg", "https://a.test/2.jpg"],
  );
  assert.deepEqual(getPostImages({ image_url: "https://a.test/only.jpg" }), [
    "https://a.test/only.jpg",
  ]);
});
test("Autocompletado de @menciones/#hashtags y detección de chat no leído", () => {
  const text = "Nos vemos en #Shi";
  const trig = detectTokenTrigger(text, text.length);
  assert.deepEqual(trig, { kind: "#", query: "Shi", start: 13, end: 17 });
  const applied = applyTokenSuggestion(text, trig!, "Shirogane");
  assert.equal(applied.nextText, "Nos vemos en #Shirogane ");

  const mentionText = "Hola @ren";
  const mTrig = detectTokenTrigger(mentionText, mentionText.length);
  assert.deepEqual(mTrig, { kind: "@", query: "ren", start: 5, end: 9 });
  assert.equal(detectTokenTrigger("correo@mail.com", 15), null);

  assert.equal(
    isConversationUnread(
      {
        participant_a: "p1",
        participant_b: "p2",
        last_message_at: "2026-12-17T12:10:00Z",
        last_sender_id: "p2",
        a_last_read_at: "2026-12-17T12:00:00Z",
        b_last_read_at: "2026-12-17T12:10:00Z",
      },
      "p1",
    ),
    true,
  );
  assert.equal(
    isConversationUnread(
      {
        participant_a: "p1",
        participant_b: "p2",
        last_message_at: "2026-12-17T12:10:00Z",
        last_sender_id: "p1",
        a_last_read_at: "2026-12-17T12:00:00Z",
        b_last_read_at: "2026-12-17T12:00:00Z",
      },
      "p1",
    ),
    false,
  );
});
