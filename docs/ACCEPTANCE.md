# Aceptación del MVP

## Base de datos y permisos: verificado

- [x] Perfil base único, rol student y sin verificación al crear auth.users.
- [x] Onboarding obligatorio y aceptación versionada.
- [x] Bloqueo de modificaciones a roles, verificación y destacado desde el cliente.
- [x] Bloqueo de edición de perfiles ajenos y autoría privada.
- [x] Confesión visible sin profile_id; autor solo consultable por staff.
- [x] Likes únicos y sin suplantación; no seguirse a uno mismo.
- [x] Reportes privados, estado no controlable por estudiantes.
- [x] Moderación exclusiva de staff y registrada.
- [x] Un único estudiante destacado.
- [x] Avatar solo con objeto verificado propio, usado una sola vez.
- [x] Limpieza de medios antiguos reserva filas antes de borrar objetos.
- [x] Prueba transaccional hospedada aprobada sin datos persistentes.

## Interfaz y compilación

- [x] TypeScript estricto y build de producción.
- [x] Hashtags Unicode y validación de imágenes.
- [x] Vista inicial inspeccionada en navegador.
- [ ] Recorrido de primer acceso con Discord y Google.
- [ ] Recorrido móvil y escritorio de todas las vistas autenticadas.
- [ ] Seguir y dejar de seguir entre personajes reales.
- [ ] Like y retirada reflejados en dos sesiones con Realtime.
- [ ] Comentarios y reportes desde dos sesiones.

## R2 y hosting

- [x] Conversión/saneamiento local de JPEG, PNG y WebP.
- [x] Rechazo de bytes falsificados y dimensiones excesivas.
- [x] Edge Function desplegada; rechaza peticiones no autorizadas.
- [ ] PUT firmado, finalización y publicación con R2 real.
- [ ] Duración/memoria de procesamiento en Edge Functions con fotos grandes.
- [ ] Rechazo de subida excesiva, firma vencida y objeto ajeno en R2 real.
- [ ] Job de limpieza y regla lifecycle staging/ configurados.
- [ ] Cloudflare Pages publicado y redirects OAuth definitivos.
- [ ] Normas oficiales y primer staff configurados.

El MVP no se considera listo para abrir al servidor hasta completar las casillas de integración pendientes.
