import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

export const configured =
  !!import.meta.env.VITE_SUPABASE_URL &&
  !!import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = configured
  ? createClient<Database>(
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_ANON_KEY,
    )
  : null;

export function db() {
  if (!supabase)
    throw new Error("Falta configurar Supabase. Consulta README.md.");
  return supabase;
}
