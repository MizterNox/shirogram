# Roadmap de Desarrollo · SHIROGRAM (Shirogane Academy · Student Network) 🎐

Documento maestro de fases acordadas con el cliente y seguimiento de validaciones.
**Regla de seguimiento:** cada vez que se complete un punto de cualquier fase, se debe **actualizar el porcentaje de esa fase y el avance global** en esta tabla. Al validar el cierre de una fase, se registra aquí el **alcance realizado** listo para entregar al cliente.

> **Nota sobre correos (Resend):** El código base de envío de incidencias con Resend ya existe (`supabase/functions/_shared/incident-email.ts`), pero su conexión queda pospuesta hasta que se priorice en una etapa posterior.

## Resumen de avance

| Fase | Estado | Progreso |
| :--- | :--- | :---: |
| **Fase 1 — Lanzamiento Base / MVP** | ✅ Completada y publicada | **100%** (5/5) |
| **Fase 2 — Comunidad y Control Administrativo** | ✅ Completada y validada en producción | **100%** (9/9) |
| **Fase 3 — Tiempo Real y Vida Diaria** | ✅ Completada y validada en producción | **100%** (3/3) |
| **Fase 4 — Expansión Especial de la Academia** | ✅ Completada y validada en producción *(Resend opcional diferido)* | **100%** (3/3) |
| **Fase 5 — Pulido UX/UI de la experiencia social base** | ✅ Completada y validada en producción | **100%** (5/5) |
| **Fase 6 — Tiempo Real: Stories, Direct y Notificaciones** | ✅ Completada y validada en producción | **100%** (4/4) |
| **Fase 7 — Vida Escolar Interactiva: Clubes, Eventos y News 2.0** | ✅ Completada y validada en producción | **100%** (4/4) |
| **Fase 8 — Centro Staff Pro, PWA Móvil y Cierre de Producción** | ✅ Completada y validada en producción | **100%** (3/3) |
| **Fase 9 — Pulido Visual Móvil/Noche + Instagram Core** | ✅ Completada y validada en producción | **100%** (4/4) |
| **Fase 10 — Experiencia Roleplay Avanzada (Notes, Highlights y Vínculos IC)** | ✅ Completada y validada en producción | **100%** (4/4) |
| **Fase 11 — Arquitectura Modular, Tipado Estricto, Rendimiento y Optimistic UI** | 🚀 Desplegada en producción *(pendiente validación del usuario)* | **100%** (5/5) |
| **Fase 12 — Validación/Sanitización, Rate Limiting, Accesibilidad WCAG y Notificaciones** | ⏳ Planificada | **0%** (0/4) |
| **Avance global del proyecto** | 🚧 En evolución (Fases 1–11 completadas) | **92%** (49/53) |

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

## Fase 3 — Tiempo Real y Vida Diaria (100%)
**Estado:** ✅ Completada, desplegada y validada en producción (`https://shirogram.pages.dev`)

- [x] **Shirogram Stories:** historias temporales de 24 horas con fotos (R2), frases y encuestas rápidas (2–4 opciones con votación en vivo), vistas para el autor, borrado por autor/staff y limpieza automática en R2 al expirar.
- [x] **Shirogram Direct:** mensajería privada IC 1 a 1 entre personajes con entrega en tiempo real (Supabase Realtime), aislamiento estricto por RLS entre participantes, buscador de personajes y acceso directo desde perfiles.
- [x] Migración `20261202205857_phase3_stories_direct` aplicada y verificada en Supabase hospedado + validación final del usuario.

### Alcance realizado (entregable al cliente — validado el 2 de diciembre de 2026)
- **Shirogram Stories (24 horas):** carrusel de historias en el Inicio con publicación de fotografías verificadas en Cloudflare R2, frases IC con fondos temáticos de la paleta Shirogane y encuestas rápidas interactivas de 2 a 4 opciones con resultados en porcentaje tras votar, contador de vistas para el autor, borrado por autor/staff y limpieza automática en R2 al vencer las 24 horas.
- **Shirogram Direct (Mensajería Privada IC):** bandeja de conversaciones 1 a 1 en tiempo real (*● En vivo*) entre personajes, buscador rápido para abrir nuevos chats, botón directo *Mensaje* desde cualquier perfil, aislamiento estricto por seguridad de filas (RLS) para que solo los participantes puedan leer o escribir, y bloqueo automático a cuentas silenciadas o suspendidas.

---

## Fase 4 — Expansión Especial de la Academia (100%) *(A futuro / por temporada)*
**Estado:** ✅ Completada, desplegada y validada en producción (`https://shirogram.pages.dev`)

- [x] **Shirogane News:** periódico digital escolar administrado por estudiantes editores designados por staff (además de staff y cuentas oficiales), con portada destacada, 5 secciones (*Portada*, *Academia*, *Rumores escolares*, *Clubes*, *Cultura y eventos*), portada opcional en R2, lector completo y archivo.
- [x] **Anuario Digital y Reputación Social:** galerías por ciclo escolar con recuerdos fotográficos y citas IC, concursos fotográficos con inscripción, votación comunitaria (sin auto-voto) y proclamación de ganadores con insignia automática, más cuadro de honor e insignias de reconocimiento IC visibles en el perfil del personaje y gestionables desde el Panel Staff.
- [x] Migración `20261202213637_phase4_news_yearbook_reputation` aplicada y verificada en Supabase hospedado + validación final del usuario.
- [x] **Correo de incidencias (Resend):** cola privada inmutable (`private.incident_digests`), tickets de un solo uso, programador horario `pg_cron`, Edge Function `incident-mail` desplegada, botón de prueba en Panel Staff y privacidad actualizada *(solo falta cargar `RESEND_API_KEY` e `INCIDENT_MAIL_ENABLED=true` en secretos de Supabase y pulsar «Probar correo Resend»)*.

### Alcance realizado (entregable al cliente — validado el 2 de diciembre de 2026)
- **Shirogane News:** periódico digital escolar IC con portada destacada, filtrado por 5 secciones (*Portada*, *Academia*, *Rumores escolares*, *Clubes*, *Cultura y eventos*), vista de lectura completa, archivo de notas y publicación autorizada para editores estudiantiles (designados desde el Panel Staff), staff y cuentas oficiales, con soporte de imágenes de portada seguras en Cloudflare R2.
- **Anuario Digital y Reputación Social:**
  - **Galerías por ciclo escolar:** álbumes organizados por ciclo/temporada donde los personajes suben recuerdos fotográficos verificados con título y cita IC.
  - **Concursos fotográficos:** apertura y cierre de concursos por staff, inscripción de 1 fotografía por personaje, votación comunitaria protegida contra auto-voto y proclamación automática de la fotografía ganadora con entrega instantánea de la insignia *Ganador Fotográfico*.
  - **Insignias de reconocimiento IC:** cuadro de honor escolar, gestión de insignias y rol *Editor News* desde el Panel Staff y exhibición de las insignias ganadas directamente en el perfil público de cada personaje.

---

## Fase 5 — Pulido UX/UI de la experiencia social base (100%)
**Estado:** ✅ Completada, desplegada y validada en producción (`https://shirogram.pages.dev`)

- [x] **Feed «Siguiendo» vs «Recientes»:** pestañas reales en Inicio respaldadas por RPC `get_following_post_ids()` con respeto estricto al anonimato.
- [x] **Ruta directa de publicación (`/p/:postId`) y compartir real:** vista dedicada de recuerdo individual y copiado del enlace exacto desde `PostCard`.
- [x] **Gestión propia de contenido:** edición de texto/ubicación (`edit_own_post`), eliminación propia de publicaciones con cola R2 (`delete_own_post`) y eliminación de comentarios propios.
- [x] **Guardados (Bookmarks) privados:** tabla `public.post_bookmarks` con RLS privado por dueño, botón de guardar en `PostCard` y pestaña *Guardados* solo en el perfil propio.
- [x] **Microinteracciones y confort visual:** doble toque/clic para dar *Me gusta* con corazón SVG animado, contador de comentarios visible, modal de Seguidores/Seguidos en perfil, lightbox/zoom fotográfico y **Modo Noche («Noche en Shirogane»)** persistente.

### Alcance realizado (entregable al cliente — validado el 17 de diciembre de 2026)
- **Navegación y salida de sesión siempre accesibles:** barra lateral con desplazamiento interno y bloque inferior fijo con **Cerrar sesión**, botón dedicado dentro del perfil propio y acceso destacado en cabecera móvil.
- **Feed social evolucionado:** selector **Lo más reciente / Siguiendo** (protegiendo el anonimato absoluto de las confesiones), enlaces directos compartibles por publicación (`/p/:postId`), doble clic/toque sobre la foto para dar *Me gusta* con animación SVG, contador visible de comentarios y visor **Lightbox** para ampliar imágenes en Feed, Shirogane News y Anuario.
- **Control del estudiante sobre su contenido:** edición en línea de descripción y ubicación (con etiqueta *Editado*), eliminación propia de publicaciones (con limpieza automática en R2) y borrado de comentarios propios.
- **Colección privada de Guardados y listas sociales:** guardado privado de recuerdos en la pestaña **Guardados** del perfil propio y modales interactivos de **Seguidores / Seguidos**.
- **Modo Noche («Noche en Shirogane»):** tema oscuro opcional persistente diseñado sobre la paleta oficial azul marino, celeste y lavanda con alto contraste.

---

## Fase 6 — Tiempo Real: Stories, Direct y Notificaciones (100%)
**Estado:** ✅ Completada, desplegada y validada en producción (`https://shirogram.pages.dev`)

- [x] **Contadores de no leídos en vivo:** badges numéricos en `Direct` y `Actividad` + vista previa del último mensaje por conversación.
- [x] **Stories evolucionadas:** barra de progreso automática con pausa, navegación por teclado, anillo visto/no visto y respuesta rápida por Direct.
- [x] **Direct enriquecido:** envío de fotos seguras vía R2 en chat privado, indicador *"escribiendo…"* en tiempo real y borrado de mensajes propios.
- [x] **Autocompletado inteligente:** sugerencias rápidas de `@personajes` y `#hashtags` oficiales al escribir publicaciones o comentarios.

### Alcance realizado (entregable al cliente — validado el 17 de diciembre de 2026)
- **Notificaciones y badges en tiempo real:** contadores numéricos automáticos en **Direct** y **Actividad** (tanto en escritorio como en barra móvil) sincronizados vía Supabase Realtime, junto con vista previa del último mensaje e indicador de no leído en cada conversación.
- **Shirogram Stories 2.0:** barra de progreso segmentada automática con pausa al mantener pulsado o al responder, control por teclado (`←`, `→`, `Espacio`, `Esc`), anillo visual diferenciado para historias nuevas vs. vistas y respuesta rápida directa al autor por Direct.
- **Shirogram Direct enriquecido:** envío de fotografías verificadas en Cloudflare R2 con zoom Lightbox, indicador en vivo **`@usuario está escribiendo…`** y eliminación de mensajes propios con limpieza automática de medios en R2.
- **Autocompletado inteligente `@` y `#`:** menú flotante con sugerencias de personajes reales y hashtags oficiales de Shirogane Academy al publicar, editar recuerdos o comentar.

---

## Fase 7 — Vida Escolar Interactiva: Clubes, Eventos IC y Shirogane News 2.0 (100%)
**Estado:** ✅ Completada, desplegada y validada en producción (`https://shirogram.pages.dev`)

- [x] **Directorio de Clubes y Pandillas:** fichas oficiales con descripción IC, listado automático de miembros y filtro de publicaciones del club.
- [x] **Calendario y Tablón de Eventos IC:** eventos de la academia con fecha, lugar, tarjeta de próximo evento en Inicio y confirmación *Asistiré (IC)*.
- [x] **Shirogane News 2.0:** comentarios IC y reacciones en artículos, buscador, enlace directo `/news/:id` y archivo de ediciones.
- [x] **Anuario mejorado:** lightbox fotográfico en galerías/concursos e histórico de concursos finalizados y ganadores por ciclo.

### Alcance realizado (entregable al cliente — validado el 17 de diciembre de 2026)
- **Directorio de Clubes y Pandillas (`/clubs`):** fichas oficiales gestionadas por staff/cuentas oficiales, agrupaciones descubiertas automáticamente desde los perfiles, listado en vivo de integrantes, botón rápido *Unirme en mi perfil* y acceso directo a las publicaciones del club.
- **Calendario y Tablón de Eventos IC (`/events`):** convocatoria de festivales, torneos y reuniones del campus, tarjeta de **Próximo Evento IC** con cuenta regresiva en el lateral del Inicio y confirmación **«Asistiré (IC)»** con lista de asistentes.
- **Shirogane News 2.0 (`/news` y `/news/:id`):** buscador de titulares, sección de archivo, enlace directo compartible por artículo, reacciones SVG (*Me encanta*, *Destacado*, *Tendencia*) y comentarios IC con autocompletado.
- **Anuario mejorado:** visor Lightbox en todas las fotos de galerías y concursos más filtro de concursos abiertos e históricos con ganadores.

---

## Fase 8 — Centro Staff Pro, PWA Móvil y Cierre de Producción (100%)
**Estado:** ✅ Completada, desplegada y validada en producción (`https://shirogram.pages.dev`)

- [x] **Panel Staff por pestañas y métricas:** secciones organizadas (*Reportes*, *Cuentas y Sanciones*, *Incidencias*, *Auditoría*), tarjeta de métricas clave e historial de sanciones revocadas.
- [x] **App instalable (PWA):** `manifest.webmanifest`, icono `ShiroMark`, service worker ligero y metadatos móviles para instalación en Android/iOS.
- [x] **Cierre de producción opcional:** guía operativa lista en `docs/PRODUCTION-CLOSURE.md` para activar Resend con secretos reales y vincular dominio propio de medios en R2.

### Alcance realizado (listo para entrega final al cliente)
- **Centro Staff Pro:** tablero con 4 métricas en vivo (*Personajes activos*, *Publicaciones de los últimos 7 días*, *Reportes pendientes* e *Incidencias abiertas*), organización en 4 pestañas (*Reportes*, *Cuentas y Sanciones*, *Incidencias*, *Auditoría*), vista separada de sanciones activas vs. historial de revocadas/expiradas y buscador de auditoría.
- **Aplicación instalable (PWA):** manifiesto web (`manifest.webmanifest`), icono SVG oficial `ShiroMark`, metadatos móviles Android/iOS y service worker seguro sin caché de APIs autenticadas para instalar SHIROGRAM en la pantalla de inicio.
- **Guía de cierre de producción:** checklist operativo en `docs/PRODUCTION-CLOSURE.md` para activar correos con Resend y dominio propio en Cloudflare R2 cuando se decida la apertura pública.

---

## Fase 9 — Pulido Visual Móvil/Noche + Instagram Core (100%)
**Estado:** ✅ Completada, desplegada y validada en producción (`https://shirogram.pages.dev`)

- [x] **Correcciones UI/UX móvil y Modo Noche:** cabecera móvil limpia con menú cajón (*Drawer*), contraste corregido en encuestas de Stories en Modo Noche, estadísticas alineadas en móvil, Modo Noche en subida/bienvenida y overlay de contadores en la cuadrícula del perfil.
- [x] **Carruseles multi-foto y filtros ligeros:** hasta 6 fotografías por publicación con deslizador/indicadores y 5 filtros visuales previos antes de subir a R2.
- [x] **Comentarios en hilo y Me gusta en comentarios:** respuestas anidadas (`parent_id`) y likes en comentarios (`public.comment_likes`) con RLS.
- [x] **Publicaciones fijadas (hasta 3) y pestaña «Etiquetados»:** fijar recuerdos arriba del perfil (`toggle_pin_post`) y ver recuerdos donde te mencionaron (excluyendo confesiones anónimas).

### Alcance realizado (entregable al cliente — validado el 17 de diciembre de 2026)
- **Experiencia móvil y Modo Noche refinados:** cabecera móvil limpia con menú cajón deslizable (*Drawer*), contraste corregido en encuestas de Stories en Modo Noche, estadísticas del perfil alineadas en móvil, tema oscuro completo en subida y bienvenida, y overlay estilo Instagram con contadores sobre la cuadrícula del perfil.
- **Álbumes multi-foto y filtros visuales:** publicación de carruseles de hasta 6 fotografías con 5 filtros previos (*Original, Shirogane, Lavanda, Atardecer, Clásico B&N*) procesados en cliente antes de R2 y visor interactivo con flechas y puntos.
- **Conversación en hilo:** respuestas anidadas a comentarios y botón *Me gusta* con contador en cada comentario.
- **Perfil personalizable:** fijar hasta 3 publicaciones destacadas arriba de tu cuadrícula y pestaña **Etiquetados** respetando siempre el anonimato de las confesiones.

---

## Fase 10 — Experiencia Roleplay Avanzada (Notes, Highlights y Vínculos IC) (100%)
**Estado:** ✅ Completada, desplegada y validada en producción (`https://shirogram.pages.dev`)

- [x] **ShiroNotes (24 h) + Ubicación/Estado IC en el campus:** notas breves encima de Direct y estado actual editable del personaje.
- [x] **Historias Destacadas (Highlights) y Amigos Cercanos:** colecciones permanentes de historias en el perfil y círculo privado para Stories.
- [x] **Portada/Banner del perfil y Vínculos IC mutuos:** banner personalizable en perfil y relaciones roleadas (*Mejor amigo/a, Rival, Pareja, Compañero*) con confirmación mutua.
- [x] **Insights privados del personaje:** resumen de alcance e interacciones visible solo para el dueño del perfil.

### Alcance realizado (listo para entrega final al cliente)
- **ShiroNotes 24 h y Estado en el campus:** burbujas rápidas de 60 caracteres con ambiente IC encima de Direct (un toque abre conversación con ese personaje) y ubicación/estado editable (*En clase, En la azotea, En la biblioteca, Entrenamiento de club…*) visible en el perfil y el panel lateral.
- **Amigos Cercanos e Historias Destacadas:** círculo privado gestionable por el dueño para publicar Stories exclusivas (con anillo verde/celeste) y opción de guardar historias públicas en colecciones permanentes (**Highlights**) visibles bajo la biografía del perfil, protegiendo sus imágenes de la expiración de 24 h en R2.
- **Portada personalizable y Vínculos IC mutuos:** banner panorámico seguro vía R2 en cada perfil y sistema de relaciones roleadas (*Mejor amigo/a, Rival IC, Pareja IC, Compañero de club, Hermano/a IC*) con solicitud y confirmación mutua entre ambos personajes.
- **Insights privados del personaje:** pestaña exclusiva del dueño en su perfil con métricas agregadas (*Publicaciones, Me gusta, Comentarios, Veces guardado, Vistas en Stories*) y tarjeta de su recuerdo más destacado.

---

## Fase 11 — Arquitectura Modular, Tipado Estricto, Rendimiento y Optimistic UI (100%)
**Estado:** 🚀 Desplegada en `https://shirogram.pages.dev` *(pendiente validación final del usuario)*

- [x] **Tipado estricto real (TypeScript):** `src/lib/database.types.ts` generado desde Supabase, `createClient<Database>()`, reducción de casts inseguros y `tsconfig.json` endurecido (`noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`).
- [x] **Modularización (`services/` + `hooks/` + `common/`):** `src/services/postsService.ts`, `src/hooks/useDebounce.ts`, `src/hooks/useInfiniteScroll.ts` y `src/components/common/Modal.tsx` reutilizable con *focus-trap*.
- [x] **Lazy Loading y paginación infinita:** `React.lazy` + `<Suspense>` en rutas secundarias y `useInfiniteScroll` (`IntersectionObserver`) en Feed y Explorar.
- [x] **Optimización de renderizado y batching:** `React.memo` en `PostCard`, callbacks estables (`useCallback`) y carga en lote de likes/comentarios/guardados por página en vez de N+1 consultas por tarjeta.
- [x] **Optimistic UI con rollback automático:** actualización inmediata y reversión segura en Me gusta (posts y comentarios), Guardados, Seguir, RSVP de eventos y reacciones en News.

---

## Fase 12 — Validación/Sanitización, Rate Limiting, Accesibilidad WCAG y Notificaciones (0%)
**Estado:** ⏳ Planificada

- [ ] **Validación y sanitización centralizada:** módulo `src/lib/validation.ts` con limpieza de caracteres de control/zero-width, validadores tipados y pruebas unitarias + *debounce* en buscadores.
- [ ] **Rate Limiting en servidor (PostgreSQL + RLS) y cliente:** tabla privada `private.action_rate_limits` y función `private.enforce_rate_limit()` aplicada a acciones críticas con pruebas PGlite.
- [ ] **Accesibilidad estándar (WCAG / ARIA):** `SkipLink`, `Modal` con *focus-trap* y restauración de foco, navegación por teclado en pestañas, `aria-busy` y verificación de contraste.
- [ ] **Motor de notificaciones en tiempo real:** canal consolidado por sesión con toasts interactivos que navegan al origen (sin romper anonimato) y soporte opcional de Web Notifications API.
