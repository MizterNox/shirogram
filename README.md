# SHIROGRAM 🎐

Red social IC de Shirogane Academy. React + Vite + TypeScript + Tailwind + Supabase + Cloudflare R2. Frontend preparado para Cloudflare Pages.

## Estado

MVP funcional publicado en https://shirogram.pages.dev. Google, Discord, R2, moderación y recorridos entre dos cuentas reales validados. La beta usa acceso Google limitado a testers y dominio de imágenes r2.dev; la apertura pública requiere los controles adicionales de lanzamiento. Consulta [el avance por fases](docs/PHASES.md), [la lista de aceptación](docs/ACCEPTANCE.md) y [las pruebas entre cuentas](docs/TWO-ACCOUNT-VALIDATION.md).

## Ejecutar

Requiere Node.js 24 LTS y npm.

1. Ejecuta npm ci.
2. Copia .env.example a .env.local y configura la URL y clave pública de Supabase.
3. Ejecuta npm run dev.
4. Abre la URL que muestra Vite. Sin las variables se muestra una pantalla informativa de configuración, sin login simulado.

Comprobaciones: npm test, npm run test:database, npm run test:images, npm run build, npm audit. npm run preview sirve la compilación de producción. El lockfile fija las versiones resueltas.

## Base de datos: primero SQL

En un proyecto **nuevo**, ejecuta supabase/schema.sql completo en SQL Editor, o aplica **todas** las migraciones de supabase/migrations/ en orden con Supabase CLI. No basta la migración inicial: el frontend exige normas v2 y la limpieza usa migraciones posteriores. No ejecutar el SQL consolidado sobre una base ya inicializada ni sobre tablas de otro producto.

Las pruebas de base usan PostgreSQL embebido PGlite: ejecutan el SQL, los triggers y las políticas como roles diferentes. Sustituyen solamente auth.users, auth.uid y los roles del entorno Supabase. No prueban PostgREST, OAuth, Realtime ni la red de Supabase.

## Autenticación

En Supabase Auth habilita Discord y Google con las credenciales de las aplicaciones registradas por el propietario.

- Registra en cada proveedor el callback de Supabase: https://PROJECT_REF.supabase.co/auth/v1/callback.
- En Supabase URL Configuration establece Site URL con el dominio de Pages.
- Añade los redirects del frontend: http://localhost:5173/auth/callback, http://127.0.0.1:5173/auth/callback y https://TU_DOMINIO/auth/callback.
- El frontend usa Supabase Auth; no crea JWT propios ni recibe secretos OAuth.
- Cada auth.users crea un perfil base con username aleatorio y rol student. El onboarding exige identidad de personaje y aceptación versionada.
- Las normas oficiales facilitadas por el propietario están íntegramente en src/content/normas.txt, visibles en /rules y durante el onboarding. src/lib/domain.ts añade información específica de SHIROGRAM. Al cambiar RULES_VERSION hay que actualizar también las funciones SQL y exigir una nueva aceptación; no actualizar perfiles automáticamente.

## Imágenes y R2

1. Crea un bucket R2 exclusivo para SHIROGRAM.
2. Configura el CORS del bucket usando config/r2-cors.json y sustituye el dominio de Pages.
3. Crea un dominio público de imágenes para el bucket y configura R2_PUBLIC_URL. Esta fase sirve imágenes por URL pública aleatoria; el login protege los datos sociales, pero una imagen compartida por URL puede verse sin sesión.
4. Configura una regla de ciclo de vida que elimine staging/ después de 1 día. Protege contra subidas abandonadas incluso si el job de limpieza no corre.
5. Crea credenciales R2 limitadas a lectura/escritura de este bucket y guarda los valores de supabase/functions/.env.example en los secretos de la Edge Function. Nunca en variables VITE_, código ni GitHub.
6. Despliega con supabase functions deploy media --project-ref PROJECT_REF. La configuración desactiva la verificación automática del gateway porque la propia función valida cada JWT con auth.getUser(); cleanup valida una autorización temporal de un solo uso emitida por la base de datos.
7. Aplica las migraciones y ejecuta supabase/admin/schedule_media_cleanup.sql en el SQL Editor. La tarea pg_cron llama a la función cada hora mediante pg_net, con una autorización de un solo uso que caduca en 5 minutos. No necesita CLEANUP_SECRET. Consulta docs/CLEANUP-VALIDATION.md para comprobar resultados y detener la tarea.

Flujo: reserva autorizada → PUT firmado por 5 minutos → verificación de tamaño, firma y dimensiones → decodificación y JPEG nuevo sin metadatos originales → asociación de una sola vez a publicación o avatar. Hasta 8 MB de entrada, 12 megapíxeles y 8192 píxeles por lado; salida hasta 2048 píxeles por lado. Límite de 20 reservas por hora y personaje.

Las validaciones de formatos y saneamiento se prueban localmente con JPEG, PNG y WebP reales. La duración y memoria de la Edge Function deben verificarse en el plan contratado con imágenes representativas antes del lanzamiento. Los límites de CPU del servicio pueden exigir reducir la resolución de entrada.

Al eliminar una publicación se elimina de la base inmediatamente y su objeto queda en cola para limpieza. La eliminación en R2 no purga automáticamente copias del navegador o una caché CDN; ajusta TTL/purga según las necesidades de moderación.

## Primer miembro del staff

Después de iniciar sesión y terminar el onboarding, un administrador ejecuta supabase/admin/bootstrap_staff.sql en SQL Editor sustituyendo el username. El script solo admite crear el primer staff y deja registro. Los navegadores no pueden cambiar roles. Las altas posteriores se gestionan por el administrador de base de datos; no hay editor de roles en el MVP.

## Incidencias técnicas

El panel staff incluye registro privado de fallos del navegador/API con usuario, pantalla, código, fechas, repeticiones, filtros, estado y nota de solución. Aviso de pendientes actualizado cada 30 segundos; retención de 30 días. No se recopilan cuerpos, credenciales ni contenido de confesiones. La captura requiere sesión/conexión y es de mejor esfuerzo. El correo se configurará después; no hay envíos activos. Consulta docs/INCIDENTS.md para alcance y validación.

## Cloudflare Pages

- Conecta el repositorio privado de GitHub a Pages.
- Rama: main. Build: npm run build. Salida: dist. Node: 24.
- Variables de build: VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY. Son públicas; usa exclusivamente la clave anon/publishable, nunca service_role.
- public/_redirects incluye la ruta de respaldo para React Router.
- Configura OAuth y CORS con el dominio definitivo antes de probar el login.
- Recompila cuando cambien variables VITE_.

## Decisiones de seguridad

- profiles.id es la identidad del personaje. La relación con auth.users se guarda en private.profile_accounts, en lugar de exponer user_id en perfiles públicos.
- posts.profile_id es NULL en confesiones. La autoría real vive en private.post_authors, sin permisos de API para usuarios normales ni publicación en Realtime.
- Los perfiles y datos sociales solo se leen con sesión y onboarding; el personaje propio se puede consultar durante el onboarding.
- Staff consulta autores mediante una RPC que valida el rol de base de datos. No confía en metadatos OAuth ni roles suministrados por el cliente.
- Grants por columna protegen role, verificación, destacado, aceptación de normas y avatar_url. El avatar solo se cambia con una imagen verificada propia.
- Actividad muestra interacciones en publicaciones con autor visible y nuevos seguidores. Se excluyen confesiones de esa vista para preservar su separación de autoría.
- Solo post_likes se publica en Supabase Realtime; no hay una suscripción a tablas de autoría. Las tablas privadas mantienen RLS y schema no expuesto.
- Solo puede existir un estudiante destacado; el cambio se serializa en una transacción.
- Las funciones SECURITY DEFINER usan search_path vacío y permisos EXECUTE explícitos.

## Estructura

- src/App.tsx: sesión, onboarding y rutas.
- src/pages.tsx: feed, explorar, publicación, perfil, actividad y staff.
- src/components/: componentes accesibles y tarjeta social.
- src/lib/: cliente Supabase, límites y reglas del producto.
- supabase/migrations/: SQL listo para SQL Editor.
- supabase/functions/media/: URLs firmadas, verificación y limpieza R2.
- scripts/: pruebas PostgreSQL y de imágenes.
- docs/: fases, validaciones y aceptación.
- .github/workflows/validate.yml: validación automática de commits.

## Fuera de alcance

Mensajes privados, historias, reels, vídeo, recomendaciones, push, múltiples personajes y estado leído/no leído. El MVP no incluye un proceso de eliminación de cuenta; antes de añadirlo hay que definir retención y borrado de medios y registros de moderación.

## Referencias técnicas

- [RLS de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Permisos por columna](https://supabase.com/docs/guides/database/postgres/column-level-security)
- [Límites de Edge Functions](https://supabase.com/docs/guides/functions/limits)
- [Tailwind con Vite](https://tailwindcss.com/docs/installation/using-vite)
- [ImageScript](https://github.com/imagescript/ImageScript)
