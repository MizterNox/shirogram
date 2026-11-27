# Avance por fases · 27 de noviembre de 2026

| Fase | Implementación | Validación | Estado |
|---|---|---|---|
| 1. Base y seguridad | Proyecto Supabase shirogram en NoxCorp; SQL, RLS, triggers, autoría privada, índices | 15 pruebas PostgreSQL locales; prueba transaccional de seguridad aprobada en Supabase | Completada |
| 2. Acceso y personaje | OAuth Discord/Google, onboarding versionado, perfiles y avatar | TypeScript y build aprobados; pantalla inicial inspeccionada | Google y onboarding reales validados; Discord habilitado, recorrido pendiente |
| 3. Red social e imágenes | Feed por cursor, explorar, seguidores, likes, comentarios, reportes, Edge Function R2 desplegada | 3 pruebas de dominio y 5 de imágenes; 8 comprobaciones HTTP remotas aprobadas | R2 real y funciones sociales validados; pendiente probar dos cuentas distintas |
| 4. Staff y entrega | Moderación, autor privado, verificación, destacado único, auditoría y CI | Moderación probada con roles diferentes en Supabase | Despliegue en Pages y prueba de recorrido completo pendientes |

## Recursos creados

- GitHub privado: https://github.com/MizterNox/shirogram
- Supabase: https://supabase.com/dashboard/project/hfizymxlkyanxuhezpta
- API: https://hfizymxlkyanxuhezpta.supabase.co
- Edge Function media: desplegada y activa; rechaza sesión ausente, JWT inválido y origen ajeno. Falta configuración R2 para procesar subidas reales.

## Comprobaciones ejecutadas

- npm test: 3 pruebas aprobadas.
- npm run test:database: 15 pruebas aprobadas. Incluye avatar, saneamiento de permisos, destacado único y reserva de objetos para limpieza.
- npm run test:images: 5 pruebas aprobadas con JPEG, PNG y WebP reales.
- npm run check:hosted: 4 tablas bloqueadas sin sesión, 3 rechazos de Edge Function y preflight CORS autorizado.
- supabase/tests/hosted-security.sql: aprobada en Supabase; termina en ROLLBACK y no deja usuarios ni publicaciones de prueba.
- TypeScript estricto y build de producción: aprobados.
- npm audit: 0 vulnerabilidades en la instalación validada.
- Realtime publica exclusivamente public.post_likes. La recepción entre dos sesiones aún debe verificarse.
- Inspección de navegador: pantalla inicial sin variables de entorno, a ancho estrecho. Queda pendiente revisar las pantallas autenticadas con OAuth real y sus tamaños de escritorio/móvil.

## Revisión automática de Supabase

Se añadieron los cinco índices de claves foráneas recomendados. Permanecen avisos informativos de índices sin uso en una base nueva. Las cuatro tablas privadas tienen RLS y ninguna política de cliente deliberadamente: el cliente no debe leerlas. Las ocho funciones SECURITY DEFINER invocables por authenticated son puntos de entrada intencionados, con comprobación de identidad/rol y search_path vacío; sus límites se prueban en la suite de seguridad.

Referencias del asesor: [tablas privadas sin políticas](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy) y [RPC privilegiadas expuestas](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable).

## Pendiente del propietario

1. Registrar/seleccionar las aplicaciones OAuth de Discord y Google e introducir sus secretos en Supabase Auth. Actualmente ambos proveedores están deshabilitados.
2. Crear el bucket R2, configurar CORS y dominio de imágenes, y guardar sus credenciales en secretos de Edge Functions.
3. Conectar el repositorio a Cloudflare Pages y fijar dominio y variables de build.
4. Sustituir las normas provisionales por las del servidor y elegir el primer staff después de completar su onboarding.

Ningún secreto de servidor debe enviarse por chat ni subirse al repositorio. Las variables públicas del frontend se guardan localmente en .env.local, ignorado por Git.

## Actualización: R2 conectado

Ver [la validación real de imágenes y funciones sociales](R2-VALIDATION.md). Esta actualización reemplaza el estado inicial de OAuth y R2 descrito arriba; Pages, limpieza programada y las pruebas de lanzamiento siguen pendientes.
