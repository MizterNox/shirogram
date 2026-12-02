# Roadmap de Desarrollo · SHIROGRAM (Shirogane Academy · Student Network) 🎐

Documento maestro de fases acordadas con el cliente y seguimiento de validaciones.
**Regla de seguimiento:** cada vez que se complete un punto de cualquier fase, se debe **actualizar el porcentaje de esa fase y el avance global** en esta tabla. Al validar el cierre de una fase, se registra aquí el **alcance realizado** listo para entregar al cliente.

> **Nota sobre correos (Resend):** El código base de envío de incidencias con Resend ya existe (`supabase/functions/_shared/incident-email.ts`), pero su conexión queda pospuesta hasta que se priorice en una etapa posterior.

## Resumen de avance

| Fase | Estado | Progreso |
| :--- | :--- | :---: |
| **Fase 1 — Lanzamiento Base / MVP** | ✅ Completada y publicada | **100%** (5/5) |
| **Fase 2 — Comunidad y Control Administrativo** | ✅ Completada y validada en producción | **100%** (9/9) |
| **Fase 3 — Tiempo Real y Vida Diaria** | 🟡 Implementada en local *(pendiente migración en Supabase y validación)* | **90%** (2/2 código · falta validación en producción) |
| **Fase 4 — Expansión Especial de la Academia** | ⬜ Pendiente | **0%** (0/3) |
| **Avance global del proyecto** | 🚧 En desarrollo | **73%** |

---

## Fase 1 — Lanzamiento Base / MVP (100%)
**Estado:** ✅ Completada y publicada (`https://shirogram.pages.dev`)

- [x] Acceso y seguridad: OAuth con Discord y Google (Google en producción), aceptación obligatoria de normas IC/OOC v2.
- [x] Perfiles de estudiante: ficha IC con foto, nombre, biografía, edad IC, curso, club, pandilla e insignia de cuenta verificada.
- [x] Inicio y publicaciones: feed minimalista (blanco, celeste, azul y lavanda), subida real a R2 vía Edge Function + Worker, descripciones con `#hashtags`, categorías temáticas y modo de Confesión Anónima.
- [x] Interacción y moderación base: likes Realtime, comentarios IC, seguidores, eliminación de contenido por staff y Estudiante de la Semana.
- [x] Entregable en línea conectado a base de datos real.

### Alcance realizado (entregable al cliente — validado)
- **Acceso y Seguridad:** inicio de sesión real con **Discord y Google** (en producción), onboarding obligatorio del personaje y aceptación versionada de las normas oficiales IC/OOC de Shirogane Academy (bloqueando el acceso social en servidor hasta completar el registro).
- **Perfiles de Estudiante:** ficha completa del personaje con foto de perfil verificada, nombre, `@usuario` único, biografía, edad IC, curso, club, pandilla, contadores de publicaciones/seguidores/seguidos, edición de campos propios e insignia de cuenta verificada para departamentos escolares.
- **Inicio y Publicaciones:** feed principal con identidad visual minimalista de Shirogane Academy (blanco, celeste, azul y detalles lavanda), navegación adaptada a escritorio (menú lateral) y móvil (barra inferior), subida de fotografías reales con validación/saneamiento automático en la nube (Cloudflare R2 + Edge Function + Worker), descripciones con `#hashtags`, las 9 categorías temáticas de la academia y modo de **Confesión Anónima 🎐** con separación real de autoría en base de datos.
- **Interacción y Moderación Base:** sistema de likes en tiempo real, comentarios IC, seguir/dejar de seguir personajes, tarjeta del **Estudiante de la Semana** y herramientas base para que el Staff elimine publicaciones fuera de lugar o destaque a un estudiante.
- **Entregable en línea:** aplicación publicada en `https://shirogram.pages.dev` (Cloudflare Pages) conectada a base de datos PostgreSQL real (Supabase) con seguridad por filas (RLS) y limpieza automática de imágenes.

*(Pendiente técnico menor a futuro: dominio propio para imágenes en producción en lugar de `workers.dev`/`r2.dev` cuando el cliente cuente con dominio).*

---

## Fase 2 — Comunidad y Control Administrativo (100%)
**Estado:** ✅ Completada, desplegada y validada en producción (`https://shirogram.pages.dev`)

### Implementado previamente
- [x] Buscador de estudiantes por nombre y `@username` en Explorar.
- [x] Filtro por categoría en Explorar.
- [x] Lista base de Actividad (likes, comentarios y nuevos seguidores) sin revelar autoría anónima.
- [x] Panel Staff con reportes, consulta privada de autoría en confesiones anónimas, gestión de verificación y registro de incidencias técnicas.

### Implementado en el cierre de Fase 2
- [x] **Explorar — Filtro por `#hashtags` oficiales de la academia:** chips de hashtags oficiales, búsqueda/filtro por hashtag, índice GIN en `posts.hashtags` y `#hashtags` clickeables en publicaciones.
- [x] **Explorar — Vitrina de publicaciones populares:** pestaña «Populares» respaldada por RPC `get_popular_post_ids()` con respeto estricto al anonimato.
- [x] **Actividad — Tiempo real y menciones `@usuario`:** tabla `public.mentions` con triggers automáticos (sin revelar autoría en confesiones anónimas), `@menciones` clickeables y actualizaciones en vivo vía Supabase Realtime.
- [x] **Panel Staff — Control de sanciones:** advertencias (`warning`), silencio (`mute`) y suspensión (`suspend`) con enforcement en RLS/RPCs, revocación y auditoría en `moderation_log`.
- [x] Migración `20261202175038_phase2_community_sanctions` aplicada y verificada en Supabase hospedado + validación final del usuario.

### Alcance realizado (entregable al cliente — validado el 2 de diciembre de 2026)
- **Sección Explorar completa:** buscador de personajes por nombre y `@usuario`, filtro por categoría temática, filtro rápido mediante chips de `#hashtags` oficiales de Shirogane Academy, búsqueda personalizada por hashtag, `#hashtags` interactivos en cada publicación y vitrina **Recientes / Populares** ordenada por interacción.
- **Centro de Actividad en tiempo real:** notificaciones en vivo (indicador *En vivo* vía Realtime) para likes, comentarios, nuevos seguidores y **menciones `@usuario`** detectadas automáticamente en publicaciones y comentarios, preservando el anonimato absoluto cuando una mención proviene de una Confesión Anónima.
- **Panel Completo de Staff:** gestión y resolución de reportes de usuarios, consulta privada de autoría en confesiones anónimas, administración de insignias de verificación y Estudiante de la Semana, registro de incidencias técnicas y **sistema completo de sanciones** (advertencias, silencio temporal/indefinido y suspensión con bloqueo real en servidor, revocación y registro de auditoría).

---

## Fase 3 — Tiempo Real y Vida Diaria (90%)
**Estado:** 🟡 Código y pruebas locales completos — **pendiente aplicar migración en Supabase hospedado, subir cambios y validación del usuario**

- [x] **Shirogram Stories:** historias temporales de 24 horas con fotos (R2), frases y encuestas rápidas (2–4 opciones con votación en vivo), vistas para el autor, borrado por autor/staff y limpieza automática en R2 al expirar.
- [x] **Shirogram Direct:** mensajería privada IC 1 a 1 entre personajes con entrega en tiempo real (Supabase Realtime), aislamiento estricto por RLS entre participantes, buscador de personajes y acceso directo desde perfiles.
- [ ] Aplicar migración `20261202000200_phase3_stories_direct.sql` en Supabase hospedado, desplegar y validación final del usuario.

### Alcance realizado (se completa tras validación del usuario)
- *Pendiente de validación.*

---

## Fase 4 — Expansión Especial de la Academia (0%) *(A futuro / por temporada)*
**Estado:** ⬜ Pendiente

- [ ] **Shirogane News:** periódico digital administrado por estudiantes/editores autorizados con noticias y rumores escolares.
- [ ] **Anuario Digital y Reputación Social:** galerías por ciclo escolar, concursos fotográficos e insignias de reconocimiento por participación IC.
- [ ] **Correo de incidencias (Resend):** configuración final de envío automático si se decide activar.

### Alcance realizado (se completa tras validación del usuario)
- *Pendiente.*
