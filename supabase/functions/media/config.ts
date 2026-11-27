export const STORAGE_KEYS = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
  "R2_PUBLIC_URL",
] as const;
export function storageConfigured(get: (key: string) => string | undefined) {
  return STORAGE_KEYS.every((key) => !!get(key)?.trim());
}
export const STORAGE_UNAVAILABLE =
  "La subida de imágenes todavía no está habilitada. Inténtalo más tarde.";
