# Punto de continuación de la Fase 1

## Continuación del 28 de noviembre · Fase 2

Bloques 2.1 y 2.2 validados para beta: benchmark cercano al límite y Worker de lectura desplegado en https://shirogram-media.jaredvalerio2006.workers.dev. El propietario renovó OAuth de Wrangler. Empaquetado aprobado en CI Linux; despliegue realizado mediante API oficial debido al aislamiento local de esbuild. R2_PUBLIC_URL actualizado en Supabase; subida real nueva confirmada desde Pages con URL Worker. JPEG existente idéntico, HEAD/304, rutas privadas y métodos de escritura comprobados. Datos técnicos retirados, limpieza HTTP 200 removed=1 y JPEG técnico HTTP 404. Tres publicaciones reales conservadas. Las URLs antiguas r2.dev siguen activas y no se reescribieron. Siguiente bloque: 2.3, acceso público OAuth; consultar PHASE-2.md para evitar repetir pruebas. workers.dev mantiene límites de beta y no sustituye una ruta definitiva para producción.

## Bloque móvil: 27 de noviembre de 2026

Actualización 2.5.a del 28 de noviembre: propietario eligió crear Resend con jaredvalerio2006@gmail.com y recibir allí avisos. Plantilla/adaptador en functions/_shared preparados, siete pruebas simuladas y TypeScript; ejemplo en docs/validation/incident-email-preview.txt. No se creó clave, cola ni cron y no se envió ningún correo. Siguiente bloque 2.5.b: cuenta lista, secretos seguros, cola privada/autorización del planificador y prueba de recepción; ver INCIDENT-EMAIL.md. El remitente resend.dev solo sirve para pruebas al dueño de la cuenta.

Último bloque del 28 de noviembre: 2.4.a/b aprobados para alcance acotado. Acceso/CORS y doce GET a concurrencia dos; propiedad autenticada HTTP 403; URL R2 genuina PUT 200 y, tras 300 segundos más margen, 403 con caducidad explícita; seis consultas de metadatos autenticadas a concurrencia dos, mediana 510 ms. Lifecycle staging/ a dos días añadido y listado, con multipart anterior conservado. No se observó la ejecución futura del lifecycle. Dos medios técnicos retirados por limpieza HTTP 200 removed=2, cero filas restantes; seis medios attached y cuatro publicaciones reales conservados. Herramienta scripts/media-qa fuera del build de Pages, servidor local y pestañas técnicas cerrados. Evidencias en docs/validation/. No representa estimación de usuarios simultáneos ni carga sostenida. Siguiente bloque: 2.5, proveedor/remitente/destinatario/frecuencia de correo; todavía no hay envíos configurados.

Actualización 2.3: el propietario publicó Google OAuth personalmente, confirmó «Usuarios externos / En producción» y probó con éxito una cuenta fuera de testers, incluida una publicación real. Recorrido funcional aprobado con evidencia reportada por el propietario, no observado directamente por el agente. Conservar esa cuenta y su publicación. /privacy y /terms publicadas, contacto expresamente autorizado, compilación y ocho pruebas aprobadas y recorrido sin sesión a 390 × 844; CI y Pages del commit 0c058a5 aprobados. Queda revisar si los enlaces de marca/dominio y origen Pages se guardaron; no inferirlo del estado En producción ni afirmar verificación de marca. Siguiente bloque: 2.4, casos negativos y carga acotada. Véase PHASE-2.md.

- Recorridos en Pages a 390 × 844: Inicio, búsqueda de personajes, Publicar, Actividad, Perfil, edición/cancelación y acceso al panel staff.
- Se corrigió la tarjeta de estudiante destacado, que se ocultaba por debajo de 1150 px: ahora aparece encima del feed en pantallas pequeñas.
- Se añadió Cerrar sesión al encabezado móvil.
- Compilación TypeScript/Vite aprobada y correcciones inspeccionadas localmente con sesión Google real.
- Seis vistas recorridas a 320 × 740 sin desbordamiento horizontal. Se verificó carga de perfil, resultados de búsqueda y estado vacío de actividad. No representa una prueba exhaustiva de todas las acciones ni de todos los dispositivos.
- La publicación real «Wasaa» pertenece al usuario: no modificar ni retirar durante las pruebas.

## Orden de continuación

Último control: aceptación real de mizternox en 2026-11-v2 confirmada, completada desde el navegador con autorización «PROCEDE» del propietario. Feed accesible.

Discord validado: el propietario completó el acceso y regresó al feed de Pages. auth.identities confirma google y discord vinculados a la misma cuenta mizternox. No son dos usuarios independientes. El propietario confirmó disponer de una cuenta secundaria; se preparó Google con prompt=select_account para permitir elegirla. Usar un origen distinto para la segunda sesión (localhost frente a shirogram.pages.dev), conservando la sesión principal. No pedir credenciales en el chat.

Actualización: segunda cuenta real qa_shirogram_2 completada y validación entre identidades aprobada: Realtime, comentarios, follows, actividad, reportes, anonimato, estados de cuenta y borrado UI autorizado. Datos técnicos e imágenes retirados; «Wasaa» conservada. Véase TWO-ACCOUNT-VALIDATION.md. El núcleo funcional de Fase 1 queda validado para beta controlada.

Pruebas reales de imágenes: subida 12 MP completada y servida a 2048 × 1536; exceso de tamaño rechazado en cliente y PNG falsificado en Edge. Datos técnicos retirados; «Wasaa» conservada. Véase IMAGE-HOSTED-VALIDATION.md.

Pruebas de imágenes ampliadas: 6 aprobadas, incluyendo imagen sintética de 4000 × 3000 (12 MP) convertida a 2048 × 1536 con proporción y menor tamaño. Prueba local; no mide memoria ni CPU de la Edge Function hospedada y no sustituye fotos complejas reales.

1. Último bloque completado: incidencias en panel staff, captura estructurada, filtros, estados/notas y aviso cada 30 segundos. Prueba real resuelta 29ba4dfd-9200-4f54-9c17-9d2fc9728eb4. El propietario eligió correo para configurar después; no activar envíos sin configurar proveedor/remitente/destinatario. Véase INCIDENTS.md.
2. Google externo En producción y acceso fuera de testers confirmados por el propietario. Imágenes nuevas mediante Worker; las anteriores conservan r2.dev. Para un lanzamiento definitivo quedan las comprobaciones de marca y ruta/dominio de imágenes indicadas en PHASE-2.md.
3. Controles adicionales de imágenes: fotografías complejas cercanas al límite, CPU/memoria, firma vencida y objeto ajeno. Usar archivos de prueba separados del contenido del usuario.
4. Revisar lifecycle staging/ como respaldo; ya funciona la limpieza cada hora.
5. Ejecutar prueba de carga antes de prometer un número de usuarios simultáneos.
6. Google, Discord, normas v2, dos cuentas reales, recorridos sociales, permisos y moderación UI ya están validados. Consultar PHASES.md y TWO-ACCOUNT-VALIDATION.md para evitar repetir trabajo aprobado.

## Imágenes y cuotas

R2 ya está integrado. Cada subida admite hasta 8 MiB en el servidor y cliente; se valida y convierte a JPEG con lado máximo 2048 px antes de publicarla. La limpieza retira medios eliminados y subidas abandonadas de más de 24 horas.

R2 Standard incluye 10 GB-mes por cuenta; no es una bolsa de 10 GB nueva y acumulable cada mes. El excedente cuesta actualmente USD 0,015 por GB-mes, más operaciones que excedan la franquicia. Un promedio de 500 KB por foto equivale aproximadamente a 20.000 fotos en 10 GB; es una estimación, no un tamaño garantizado. No se activó ningún plan de pago adicional.

Fuentes: https://developers.cloudflare.com/r2/pricing/ y https://developers.cloudflare.com/r2/platform/limits/.

El agente no puede cambiar de cuota de cinco horas a semanal. Los avances se guardan por bloques para facilitar la continuación; dividir el trabajo no garantiza un consumo concreto.
