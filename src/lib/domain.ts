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
export const RULES_VERSION = "2026-11-v2";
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
  banner_url?: string | null;
  campus_status?: string;
  bio: string;
  character_age: number | null;
  grade_course: string;
  club: string;
  gang: string | null;
  role: "student" | "staff" | "official";
  is_verified: boolean;
  is_featured: boolean;
  is_news_editor?: boolean;
  accepted_ic_rules: boolean;
  rules_version: string | null;
};
export type PostMediaItem = {
  id: string;
  image_url: string;
  position: number;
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
  updated_at?: string | null;
  pinned_at?: string | null;
  profiles: Profile | null;
  post_media?: PostMediaItem[];
};
export function getPostImages(post: Pick<Post, "image_url" | "post_media">) {
  const extras = (post.post_media || [])
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((m) => m.image_url)
    .filter(Boolean);
  if (extras.length > 0) return extras;
  return post.image_url ? [post.image_url] : [];
}
export const photoFilters = [
  { id: "original", label: "Original", css: "none" },
  {
    id: "shirogane",
    label: "Shirogane",
    css: "brightness(1.04) contrast(1.06) saturate(1.12)",
  },
  {
    id: "lavender",
    label: "Lavanda",
    css: "brightness(1.02) contrast(1.05) saturate(1.1) hue-rotate(-10deg)",
  },
  {
    id: "sunset",
    label: "Atardecer",
    css: "contrast(1.06) saturate(1.2) sepia(0.2)",
  },
  {
    id: "mono",
    label: "Clásico B&N",
    css: "grayscale(1) contrast(1.12)",
  },
] as const;
export type PhotoFilterId = (typeof photoFilters)[number]["id"];
export const campusStatusPresets = [
  "En clase",
  "En la azotea",
  "En la biblioteca",
  "Entrenamiento de club",
  "Patio central",
  "Cafetería",
  "Fuera del campus",
] as const;
export const noteMoods = ["campus", "music", "study", "club", "night"] as const;
export type NoteMood = (typeof noteMoods)[number];
export const noteMoodLabels: Record<NoteMood, string> = {
  campus: "Campus",
  music: "Música",
  study: "Estudio",
  club: "Club",
  night: "Noche",
};
export type ShiroNote = {
  profile_id: string;
  content: string;
  mood: NoteMood;
  created_at: string;
  expires_at: string;
  profiles: Profile | null;
};
export const highlightIcons = [
  "sparkles",
  "camera",
  "heart",
  "music",
  "crown",
  "flame",
] as const;
export type HighlightIcon = (typeof highlightIcons)[number];
export type StoryHighlight = {
  id: string;
  profile_id: string;
  title: string;
  icon: HighlightIcon;
  created_at: string;
};
export type HighlightItem = {
  id: string;
  highlight_id: string;
  profile_id: string;
  kind: "photo" | "text";
  image_url: string | null;
  caption: string;
  bg_style: "sky" | "lavender" | "academy" | "midnight";
  created_at: string;
};
export const relationTypes = [
  "best_friend",
  "rival",
  "partner",
  "clubmate",
  "sibling",
] as const;
export type RelationType = (typeof relationTypes)[number];
export const relationLabels: Record<RelationType, string> = {
  best_friend: "Mejor amigo/a",
  rival: "Rival IC",
  partner: "Pareja IC",
  clubmate: "Compañero de club",
  sibling: "Hermano/a IC",
};
export type CharacterLink = {
  id: string;
  requester_id: string;
  addressee_id: string;
  relation_type: RelationType;
  status: "pending" | "accepted";
  created_at: string;
  requester: Profile | null;
  addressee: Profile | null;
};
export type CharacterInsights = {
  total_posts: number;
  total_likes: number;
  total_comments: number;
  total_saves: number;
  story_views: number;
  top_post: {
    id: string;
    image_url: string;
    caption: string;
    likes_count: number;
    comments_count: number;
  } | null;
};
export type ThemeMode = "light" | "night";
export function postSharePath(postId: string) {
  return "/p/" + encodeURIComponent(postId);
}
export function canManagePost(
  post: Pick<Post, "profile_id" | "is_anonymous">,
  me: Pick<Profile, "id"> | null,
) {
  return Boolean(me && !post.is_anonymous && post.profile_id === me.id);
}
export type Story = {
  id: string;
  profile_id: string;
  kind: "photo" | "text" | "poll";
  image_url: string | null;
  caption: string;
  bg_style: "sky" | "lavender" | "academy" | "midnight";
  audience?: "all" | "close_friends";
  poll_question: string | null;
  poll_options: string[] | null;
  created_at: string;
  expires_at: string;
  profiles: Profile | null;
};
export type Conversation = {
  id: string;
  participant_a: string;
  participant_b: string;
  last_message_at: string;
  last_message_preview?: string;
  last_sender_id?: string | null;
  a_last_read_at?: string;
  b_last_read_at?: string;
  created_at: string;
  a: Profile | null;
  b: Profile | null;
};
export type DirectMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  image_url?: string | null;
  created_at: string;
};
export function isConversationUnread(
  c: Pick<
    Conversation,
    | "participant_a"
    | "participant_b"
    | "last_message_at"
    | "last_sender_id"
    | "a_last_read_at"
    | "b_last_read_at"
  >,
  myId: string,
) {
  if (!c.last_sender_id || c.last_sender_id === myId) return false;
  const lastRead =
    c.participant_a === myId ? c.a_last_read_at : c.b_last_read_at;
  if (!lastRead) return true;
  return new Date(c.last_message_at).getTime() > new Date(lastRead).getTime();
}
export type TokenTrigger = {
  kind: "@" | "#";
  query: string;
  start: number;
  end: number;
};
export function detectTokenTrigger(
  text: string,
  cursorPos: number,
): TokenTrigger | null {
  const before = text.slice(0, Math.max(0, cursorPos));
  const match = before.match(/(?:^|[\s(])([@#])([\p{L}\p{N}_]{0,24})$/u);
  if (!match) return null;
  const kind = match[1] as "@" | "#";
  const query = match[2];
  const tokenLen = 1 + query.length;
  return {
    kind,
    query,
    start: cursorPos - tokenLen,
    end: cursorPos,
  };
}
export function applyTokenSuggestion(
  text: string,
  trigger: TokenTrigger,
  value: string,
) {
  const inserted = trigger.kind + value + " ";
  const nextText =
    text.slice(0, trigger.start) + inserted + text.slice(trigger.end);
  return {
    nextText,
    nextCursor: trigger.start + inserted.length,
  };
}
export function storyTimeLeft(expiresAt: string, now = Date.now()) {
  const diffMs = new Date(expiresAt).getTime() - now;
  if (diffMs <= 0) return "Expirada";
  const hours = Math.floor(diffMs / 3600000);
  if (hours >= 1) return hours + " h restantes";
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  return mins + " min restantes";
}
export const newsSections = [
  "portada",
  "academia",
  "rumores",
  "clubes",
  "cultura",
] as const;
export const newsSectionLabels: Record<NewsArticle["section"], string> = {
  portada: "Portada",
  academia: "Academia",
  rumores: "Rumores escolares",
  clubes: "Clubes",
  cultura: "Cultura y eventos",
};
export const yearbookCycles = [
  "Ciclo 2026-2027",
  "2026 · Otoño",
  "2026 · Invierno",
  "2026 · Primavera",
  "2026 · Verano",
] as const;
export const badgePresets = [
  { code: "espiritu_shirogane", label: "Espíritu Shirogane", icon: "sparkles" as const },
  { code: "corresponsal_news", label: "Corresponsal News", icon: "newspaper" as const },
  { code: "ojo_fotografico", label: "Ojo Fotográfico", icon: "camera" as const },
  { code: "lider_club", label: "Líder de Club", icon: "crown" as const },
  { code: "alma_comunidad", label: "Alma de la Comunidad", icon: "heart" as const },
  { code: "merito_academico", label: "Mérito Escolar", icon: "award" as const },
] as const;
export type NewsArticle = {
  id: string;
  author_id: string;
  title: string;
  summary: string;
  body: string;
  section: "portada" | "academia" | "rumores" | "clubes" | "cultura";
  cover_image_url: string | null;
  is_featured: boolean;
  is_archived: boolean;
  created_at: string;
  profiles: Profile | null;
};
export type YearbookEntry = {
  id: string;
  cycle: string;
  profile_id: string;
  image_url: string;
  title: string;
  quote: string;
  created_at: string;
  profiles: Profile | null;
};
export type PhotoContest = {
  id: string;
  title: string;
  theme: string;
  cycle: string;
  status: "open" | "closed";
  winner_entry_id: string | null;
  created_by: string;
  created_at: string;
};
export type ContestEntry = {
  id: string;
  contest_id: string;
  profile_id: string;
  image_url: string;
  caption: string;
  created_at: string;
  profiles: Profile | null;
};
export type ProfileBadge = {
  id: string;
  profile_id: string;
  code: string;
  label: string;
  icon: "award" | "camera" | "newspaper" | "sparkles" | "heart" | "crown";
  note: string;
  created_at: string;
};
export function canEditNews(p: Profile | null) {
  return !!(p && (p.role === "staff" || p.role === "official" || p.is_news_editor));
}
export function canManageGroups(p: Profile | null) {
  return !!(p && (p.role === "staff" || p.role === "official"));
}
export function newsArticlePath(articleId: string) {
  return "/news/" + encodeURIComponent(articleId);
}
export const eventCategories = [
  "festival",
  "torneo",
  "club",
  "academia",
  "especial",
] as const;
export const eventCategoryLabels: Record<AcademyEvent["category"], string> = {
  festival: "Festival",
  torneo: "Torneo",
  club: "Reunión de club",
  academia: "Academia",
  especial: "Evento especial",
};
export const newsReactionKinds = ["heart", "sparkles", "flame"] as const;
export const newsReactionLabels: Record<NewsReactionKind, string> = {
  heart: "Me encanta",
  sparkles: "Destacado",
  flame: "Tendencia",
};
export type NewsReactionKind = (typeof newsReactionKinds)[number];
export type AcademyGroup = {
  id: string;
  slug: string;
  name: string;
  kind: "club" | "gang";
  description: string;
  hashtag: string;
  meeting_info: string;
  leader_profile_id: string | null;
  created_by: string;
  created_at: string;
  leader?: Profile | null;
};
export type AcademyEvent = {
  id: string;
  title: string;
  description: string;
  location: string;
  starts_at: string;
  category: (typeof eventCategories)[number];
  group_id: string | null;
  created_by: string;
  is_cancelled: boolean;
  created_at: string;
  group?: { id: string; name: string; kind: "club" | "gang" } | null;
};
export type NewsComment = {
  id: string;
  article_id: string;
  profile_id: string;
  content: string;
  created_at: string;
  profiles: Profile | null;
};
export function formatEventCountdown(startsAt: string, now = Date.now()) {
  const diffMs = new Date(startsAt).getTime() - now;
  if (diffMs <= 0) return "Finalizado";
  const hours = Math.floor(diffMs / 3600000);
  if (hours < 1) {
    const mins = Math.max(1, Math.floor(diffMs / 60000));
    return "En " + mins + " min";
  }
  if (hours < 24) return "En " + hours + " h";
  const days = Math.floor(hours / 24);
  return days === 1 ? "Mañana" : "En " + days + " días";
}
export function isReady(p: Profile | null) {
  return !!(
    p?.accepted_ic_rules &&
    p.rules_version === RULES_VERSION &&
    p.full_name &&
    p.character_age &&
    p.grade_course
  );
}
export const officialHashtags = [
  "Shirogane",
  "VidaEscolar",
  "Clubes",
  "Confesiones",
  "EventosOficiales",
  "OutfitDelDia",
  "NocheEnShirogane",
  "Pandillas",
] as const;
export const sanctionLabels: Record<Sanction["kind"], string> = {
  warning: "Advertencia",
  mute: "Silencio",
  suspend: "Suspensión",
};
export type Sanction = {
  id: string;
  profile_id: string;
  staff_id: string;
  kind: "warning" | "mute" | "suspend";
  reason: string;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
};
export function isSanctionActive(s: Sanction, now = Date.now()) {
  if (s.revoked_at) return false;
  if (!s.expires_at) return true;
  return new Date(s.expires_at).getTime() > now;
}
export function normalizeHashtag(raw: string) {
  return raw
    .trim()
    .replace(/^#+/, "")
    .replace(/[^\p{L}\p{N}_]/gu, "")
    .toLowerCase()
    .slice(0, 40);
}
export function mentions(text: string) {
  return [...text.matchAll(/(?:^|[^\p{L}\p{N}_])@([a-zA-Z0-9_]{3,24})/gu)].map(
    (m) => m[1].toLowerCase(),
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
