# Aceptación del MVP

Alcance funcional original de Fase 1: implementado y validado para beta controlada. Los controles adicionales de apertura pública figuran separados al final.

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
- [x] Google, onboarding y sesión real en Pages.
- [x] Login real con Discord y retorno al feed de Pages; identidad vinculada al perfil principal.
- [x] Recorrido básico móvil/escritorio de las vistas; búsqueda, formularios, perfiles, publicación, actividad y staff. No es una matriz exhaustiva de dispositivos.
- [x] Seguir y dejar de seguir entre personajes reales.
- [x] Like y retirada con Realtime entre dos pestañas de la misma cuenta.
- [x] Realtime entre dos cuentas independientes.
- [x] Comentarios y reportes desde dos sesiones.

## R2 y hosting

- [x] Conversión/saneamiento local de JPEG, PNG y WebP.
- [x] Rechazo de bytes falsificados y dimensiones excesivas.
- [x] Edge Function desplegada; rechaza peticiones no autorizadas.
- [x] PUT firmado, finalización y publicación con R2 real desde localhost y Pages.
- [x] Subida real de 12 MP procesada en Edge y servida por R2 a 2048 × 1536.
- [x] Rechazo de archivo mayor de 8 MiB en cliente y PNG falsificado en Edge real.
- [ ] Medición CPU/memoria con fotografías complejas cercanas al límite.
- [ ] Firma vencida y objeto ajeno desde otra cuenta en R2 real.
- [x] Job de limpieza real: cron, Edge y eliminación R2 comprobados.
- [ ] Regla lifecycle staging/ como respaldo.
- [x] Cloudflare Pages publicado y redirects OAuth de producción configurados.
- [x] Primer staff mizternox; reportes, autoría y estados de cuentas desde UI.
- [x] Borrado por función moderate y auditoría; confirmación/cancelación desde UI.
- [x] Confirmación final de borrado desde navegador con autorización del propietario; auditoría y retirada comprobadas.
- [x] Normas oficiales entregadas por el propietario e integradas sin modificar el texto.
- [x] Nueva versión obliga a aceptar nuevamente, conserva el personaje y registra versión/fecha.
- [x] Aceptación real de v2 de la cuenta principal completada en navegador con autorización del propietario.
- [ ] Dominio de imágenes de producción (actualmente r2.dev).

## Controles adicionales antes de apertura pública

Las casillas pendientes sobre fotografías complejas/CPU, firma vencida/objeto ajeno, lifecycle de respaldo y dominio de imágenes se mantienen abiertas. También falta revisar el paso de Google de testers a audiencia pública y ejecutar una prueba de carga. La validación funcional no equivale a autorización para anunciar una apertura pública sin estos controles.

## Último bloque: incidencias

- [x] Registro estructurado con usuario derivado en servidor y exclusión de contenido sensible.
- [x] Aviso de pendientes para staff y panel con búsqueda/filtros.
- [x] Revisión, resolución, nota, agrupación y auditoría.
- [x] Captura de fallos de API, imágenes, render y errores no controlados; transporte sin recursión.
- [x] Permisos y recorrido de registro/seguimiento comprobados en backend real.
- [ ] Envío por correo: configurar después, según elección del propietario.
