---
name: shirogram-db-security
description: Patrones obligatorios de PostgreSQL, Supabase RLS, Realtime, anonimato y pruebas PGlite para SHIROGRAM. Úsala antes de crear o modificar tablas, políticas, triggers o RPCs.
---

# Patrones de Base de Datos y Seguridad · SHIROGRAM

## Reglas obligatorias de SQL

1. **Esquemas:**
   - Datos privados sensibles (`profile_accounts`, `post_authors`, `media`, `avatar_media`, `cleanup_tickets`, `incidents`) viven en el esquema `private` (sin exposición en PostgREST).
   - Tablas consultables por la app viven en `public` con RLS siempre activado.
2. **Funciones auxiliares existentes (reutilizar, no duplicar):**
   - `public.my_profile_id()`: UUID del personaje del usuario autenticado (`auth.uid()`).
   - `public.is_ready()`: onboarding completado y normas versión vigente (`2026-11-v2`).
   - `public.is_staff()`: valida `role = 'staff'` en base de datos.
   - `public.is_muted()` / `public.is_suspended()`: valida sanciones activas en `public.sanctions`.
3. **Funciones `SECURITY DEFINER`:**
   - Siempre declarar `set search_path = ''` y calificar esquemas (`public.`, `private.`).
   - Revocar `execute` de `public, anon` (y de `authenticated` si es solo para `service_role`) y otorgar `grant execute` explícitamente.
4. **Políticas RLS y sanciones:**
   - Lectura social: `public.is_ready() and not public.is_suspended()`.
   - Escritura social: `public.is_ready() and not public.is_muted()`.
   - Acciones de moderación: `public.is_staff() and public.is_ready()` + insertar registro en `public.moderation_log`.
5. **Anonimato y Realtime:**
   - Nunca publicar tablas del esquema `private` en `supabase_realtime`.
   - Cualquier tabla relacionada con confesiones anónimas debe dejar `actor_profile_id` / `profile_id` en `NULL` cuando `is_anonymous = true`.
6. **Pruebas obligatorias:**
   - Toda migración nueva debe ejecutarse y probarse en `scripts/test-database.mjs` (PGlite) verificando: acceso denegado a `anon`, bloqueo por onboarding/sanciones, imposibilidad de elevar privilegios y preservación de anonimato.
