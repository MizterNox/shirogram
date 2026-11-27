export const categories = [
  "My daily life",
  "Outfit of the day",
  "School moments",
  "Friendship",
  "Anonymous thoughts",
  "Late night",
  "Club activities",
  "Gang life",
  "Official Event",
] as const;
export const categoryLabels: Record<string, string> = {
  "My daily life": "Mi día a día",
  "Outfit of the day": "Outfit del día",
  "School moments": "Momentos en la academia",
  Friendship: "Amistad",
  "Anonymous thoughts": "Confesiones",
  "Late night": "Noche en Shirogane",
  "Club activities": "Actividades de club",
  "Gang life": "Vida de pandilla",
  "Official Event": "Evento oficial",
};
export const RULES_VERSION = "2026-11-v1";
export const rules = [
  "Publica como tu personaje y mantén las interacciones dentro del rol (IC).",
  "No compartas datos personales OOC ni contenido de otras personas sin permiso.",
  "Respeta a la comunidad y utiliza los reportes para avisar al staff.",
  "Las confesiones ocultan tu identidad ante estudiantes; el staff puede consultar la autoría para moderar.",
];
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export type Profile = {
  id: string;
  username: string;
  full_name: string;
  avatar_url: string | null;
  bio: string;
  character_age: number | null;
  grade_course: string;
  club: string;
  gang: string | null;
  role: "student" | "staff" | "official";
  is_verified: boolean;
  is_featured: boolean;
  accepted_ic_rules: boolean;
  rules_version: string | null;
};
export type Post = {
  id: string;
  profile_id: string | null;
  image_url: string;
  caption: string;
  location: string;
  category: string;
  is_anonymous: boolean;
  created_at: string;
  profiles: Profile | null;
};
export function isReady(p: Profile | null) {
  return !!(
    p?.accepted_ic_rules &&
    p.rules_version === RULES_VERSION &&
    p.full_name &&
    p.character_age &&
    p.grade_course
  );
}
export function hashtags(text: string) {
  return [...text.matchAll(/#[\p{L}\p{N}_]+/gu)].map((m) => m[0]);
}
export function validateImage(file: Pick<File, "type" | "size">) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    return "Usa una imagen JPEG, PNG o WebP.";
  if (file.size < 1 || file.size > MAX_IMAGE_BYTES)
    return "La imagen debe pesar entre 1 byte y 8 MB.";
  return null;
}
export function timeAgo(date: string) {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(date).getTime()) / 60000),
  );
  return minutes < 1
    ? "Ahora"
    : minutes < 60
      ? minutes + " min"
      : minutes < 1440
        ? Math.floor(minutes / 60) + " h"
        : new Date(date).toLocaleDateString("es", {
            day: "numeric",
            month: "short",
          });
}
