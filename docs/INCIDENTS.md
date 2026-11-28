# Incidencias técnicas

Implementadas en el panel staff. El propietario eligió panel y correo, con el envío de correo para configurar después. **No se envían correos todavía.**

## Uso

El staff ve un aviso de incidencias pendientes en la navegación de la aplicación y un panel en /staff. Se actualizan cada 30 segundos. Hay filtros por estado y búsqueda por username o prefijo del código de incidencia. Se muestran hasta 100 resultados por búsqueda.

Cada registro identifica al personaje afectado, pantalla normalizada, operación, código técnico, referencia de archivo/línea cuando está disponible, primera/última fecha y número de repeticiones. El staff puede marcar Nueva, En revisión o Resuelta y guardar una nota de solución. Los cambios de seguimiento quedan auditados en moderation_log. Una nueva ocurrencia de una incidencia resuelta vuelve a abrirla.

«Comprobar registro» crea una incidencia claramente marcada como prueba utilizando el mismo transporte del navegador. Solo staff puede crear ese tipo de prueba. No representa un fallo real.

## Captura y privacidad

- Fallos de las solicitudes Supabase que pasan por result(), reserva/subida/finalización de imágenes, errores de render y errores/promesas no controlados del navegador.
- El actor se obtiene en el servidor mediante la sesión; el cliente no puede proporcionar otro usuario.
- Solo se envían campos estructurados y validados. No se guardan mensajes originales, cuerpos de peticiones/respuestas, cabeceras, cookies, JWT, URLs completas, fotos ni texto de publicaciones o confesiones. La explicación del panel se deriva del código técnico; no es una copia del mensaje original del error.
- Se normalizan las rutas /u/usuario y /auth/callback; no se guardan parámetros ni fragmentos OAuth.
- Tablas privadas con RLS y sin permisos de tabla para clientes. Lectura, contador y gestión mediante RPC que exigen staff.
- Dedupe del navegador durante 60 segundos y máximo de 30 envíos por cuenta y hora. El transporte de diagnóstico no lanza nuevos errores ni vuelve a pasar por result(). El usuario recibe un código de referencia cuando el registro se confirma dentro del plazo de diagnóstico.
- Retención de 30 días desde la última ocurrencia, aplicada diariamente mediante pg_cron.

## Límites

Es captura de mejor esfuerzo: necesita sesión autenticada y conexión al backend. No identifica visitantes anteriores al login, no reintenta errores offline indefinidamente y no sustituye los logs de Auth/Edge, una monitorización de infraestructura o un sistema de guardias. Los errores esperados de validación/autorización se filtran para evitar alertas innecesarias. El límite de envíos puede omitir eventos adicionales. Los metadatos enviados por un navegador no son prueba de conducta indebida.

## Validación

- 8 pruebas frontend aprobadas: incluyen exclusión de datos sensibles, normalización y clasificación.
- 22 pruebas PostgreSQL aprobadas: incluyen actor derivado, agrupación, estados/notas/auditoría, reapertura, límites y rechazo de accesos anónimos/estudiantes.
- Migración aplicada en Supabase real; prueba transaccional con la identidad del estudiante confirma que puede registrar su incidencia pero no leer, contar ni gestionar las del sistema. ROLLBACK al terminar.
- Recorrido en navegador con backend real: prueba 29ba4dfd-9200-4f54-9c17-9d2fc9728eb4, usuario mizternox, aviso de pendientes, búsqueda por prefijo, nota, En revisión y Resuelta comprobados. Se conserva resuelta y marcada como prueba.
- Advisors revisado. Nuevas tablas privadas sin políticas y RPC autenticadas SECURITY DEFINER son intencionadas: permisos de tabla revocados y controles internos probados. Referencias: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy y https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable.

Correo, bloque 2.5.a: el propietario eligió Resend y destinatario jaredvalerio2006@gmail.com; creará su cuenta. Plantilla y adaptador puros preparados, siete pruebas simuladas y comprobación TypeScript. Propuesta de resumen horario, sin cola ni cron todavía. No se han creado credenciales ni realizado envíos. Véase INCIDENT-EMAIL.md para la continuación y los límites del remitente de prueba sin dominio propio.
