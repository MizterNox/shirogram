# Normas oficiales integradas

Fuente: Normas.txt entregado por el propietario. Copia exacta, verificada byte a byte, en src/content/normas.txt. No se alteró el contenido de las normas.

- Página /rules accesible sin iniciar sesión y desde el perfil, el pie del feed y la pantalla de acceso.
- Normativa de Discord y normativa de roleplay disponibles íntegramente en secciones desplegables. Lectura móvil comprobada a 390 × 844, con regiones desplazables accesibles por teclado.
- La información específica de funcionamiento de SHIROGRAM está separada del documento oficial.
- Versión nueva: 2026-11-v2. El onboarding conserva los datos del personaje al solicitar una nueva aceptación.
- El cliente envía la versión mostrada. La función complete_onboarding rechaza una versión antigua o ausente, además de exigir aceptación explícita.
- is_ready y media_reserve exigen la versión vigente. Los perfiles anteriores no se actualizan automáticamente ni se consideran aceptantes de las nuevas normas.
- Se guarda la última versión aceptada y su fecha. Esto no constituye un historial de todas las aceptaciones.

Validación: build TypeScript/Vite aprobado, 5 pruebas frontend y 18 pruebas PostgreSQL aprobadas. Prueba transaccional en Supabase hospedado: rechazo de v1 y aceptación de v2 bajo rol authenticated; se hizo ROLLBACK. La aceptación real de mizternox continúa en v1 hasta que el propietario la complete personalmente. Acceso de anon a la función de aceptación denegado. Advisors sin categorías nuevas de avisos.

Actualización: tras la autorización «PROCEDE» del propietario se completó la aceptación desde el navegador. La base de datos confirmó rules_version=2026-11-v2 y rules_accepted_at=2026-11-27 22:17:55 UTC; el feed volvió a cargarse. La prueba con ROLLBACK anterior no había modificado la aceptación real. La Fase 1 continúa con Discord, pruebas entre dos cuentas y los restantes controles de imágenes indicados en LAUNCH-CHECKPOINT.md.
