import { requestError } from "./errors";
import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const configured = !!url && !!key;
export const supabase = configured ? createClient(url, key) : null;
export function db() {
  if (!supabase)
    throw new Error("Falta configurar Supabase. Consulta README.md.");
  return supabase;
}
export async function result<
  T extends { data: unknown; error: { message: string } | null },
>(request: PromiseLike<T>): Promise<NonNullable<T["data"]>> {
  const { data, error } = await request;
  if (error) throw await requestError(error);
  return data as NonNullable<T["data"]>;
}
export async function uploadImage(file: File) {
  const reserve = await result(
    db().functions.invoke("media", {
      body: { action: "reserve", size: file.size, mime: file.type },
    }),
  );
  const uploaded = await fetch(reserve.upload_url, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!uploaded.ok) throw new Error("No se pudo subir la imagen.");
  await result(
    db().functions.invoke("media", {
      body: { action: "finalize", id: reserve.id },
    }),
  );
  return reserve.id as string;
}
