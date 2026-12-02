---
name: shirogram-media-r2
description: Flujo seguro de subida, validación, entrega y limpieza de imágenes con Cloudflare R2, Supabase Edge Function y Cloudflare Worker en SHIROGRAM. Úsala para avatares, publicaciones, Stories (24h), News o Anuario.
---

# Gestión Segura de Medios en Cloudflare R2 · SHIROGRAM

## Flujo obligatorio de subida
1. **Validación en cliente:** Verificar MIME (`image/jpeg`, `image/png`, `image/webp`) y tamaño (`<= 8 MB`) usando `validateImage()` en `src/lib/domain.ts`.
2. **Reserva (`action: "reserve"`):** La Edge Function `supabase/functions/media/index.ts` valida JWT (`auth.getUser()`), `is_ready()`, `not is_muted()` y límite de 20 reservas/hora vía `public.media_reserve()`. Genera una clave aleatoria `staging/<uuid>` (sin ID de usuario) y devuelve una URL PUT firmada válida por 5 minutos.
3. **Subida directa:** El navegador ejecuta `PUT` a R2 con `Content-Type` exacto.
4. **Finalización (`action: "finalize"`):** La Edge Function descarga el objeto de `staging/`, verifica tamaño real, firma mágica y dimensiones (máx. 12 MP / 8192 px), decodifica y re-codifica a JPEG limpio sin metadatos EXIF con `ImageScript` (máx. 2048 px), guarda en `images/<uuid>.jpg`, marca `status = 'ready'` y borra `staging/`.
5. **Asociación única:** Una RPC (`create_post`, `set_avatar`, o futura `create_story`) consume el medio (`status = 'attached'`) validando `profile_id = my_profile_id()`. Un medio nunca puede reutilizarse ni adjuntarse por otro usuario.
6. **Entrega y limpieza:**
   - Entrega pública vía Worker `cloudflare/media-worker` (solo `GET`/`HEAD`/`OPTIONS` sobre `images/<uuid>.jpg`).
   - Limpieza horaria vía `pg_cron` + `pg_net` con tickets de un solo uso (`private.cleanup_tickets`), más regla lifecycle de respaldo en R2 para `staging/`.
   - Para **Stories 24 h (Fase 3)**, extender la limpieza programada para marcar como `deleting` los medios de historias expiradas.
