# Fase 2 · preparación de lanzamiento por bloques

Alcance asumido a partir de los pendientes del MVP: preparar apertura pública. No se añaden historias, reels ni mensajes privados en esta fase.

## 2.1 · Imagen compleja cercana al límite — validación aprobada

28 de noviembre de 2026. Se añadió `npm run benchmark:images`, independiente de la batería habitual y sin dependencias nuevas. Genera ruido RGB determinista de 4000 × 3000, elige una calidad JPEG que entre en 8 MiB y procesa la imagen en un proceso Node aislado. Los archivos generados y las métricas se guardan en work/phase2-images, fuera del código de la aplicación.

| Medida | Resultado |
|---|---:|
| Entrada | 7.619.223 bytes; 4000 × 3000; JPEG calidad 80 |
| Salida | 1.327.483 bytes; 2048 × 1536 |
| Tiempo local del saneamiento | 657 ms |
| CPU del proceso local durante saneamiento | 874 ms |
| RSS máximo del proceso local | 174 MiB |
| Subida + finalización + regreso al feed publicado | 10.218 ms |
| Dos peticiones POST de media en logs hospedados | HTTP 200; 2022 y 4360 ms de ejecución total |

La subida se realizó desde shirogram.pages.dev con la cuenta staff y el archivo complejo, usando el flujo normal de URL firmada. La imagen final de R2 cargó correctamente a 2048 × 1536.

**Límites de la evidencia:** es una imagen sintética de alta complejidad, no una fotografía de cámara. Las cifras de CPU/RSS pertenecen a Node local; no se atribuyen a la Edge Function. Los tiempos de los logs hospedados incluyen espera de servicios/red y no miden CPU. Una ejecución aprobada no es una prueba de carga, concurrencia o garantía de rendimiento.

La publicación temporal «QA Fase 2.1 imagen compleja 20261128» se retiró con moderate bajo identidad staff. Limpieza real R2: HTTP 200, removed=1; cero filas de esa publicación y su medio. No se alteraron publicaciones ajenas a la prueba.

Referencia de límites de Edge consultada: https://supabase.com/docs/guides/functions/limits. Siguen pendientes mediciones representativas de consumo en el entorno hospedado y bajo concurrencia.

## 2.2 · Entrega de imágenes — operativo y validado para beta

28 de noviembre de 2026. Se compararon R2, Cloudinary e ImageKit. El propietario indicó continuar después de recomendar mantener R2, ya integrado. No hay dominio propio. Se preparó un Worker `shirogram-media` con binding al bucket existente `shirogram`, disponible mediante workers.dev cuando se despliegue.

- Solo permite GET/HEAD/OPTIONS sobre `images/<uuid>.jpg`; bloquea staging, listado y métodos de escritura.
- Entrega el cuerpo como stream, fuerza JPEG/nosniff, permite CORS público y limita la caché del navegador a cinco minutos. Soporta ETag/304.
- No modifica la carga firmada ni la verificación de imágenes en Edge. No cambia por sí mismo las URLs de publicaciones anteriores.
- Cinco pruebas locales del handler y comprobación TypeScript aprobadas. Se añadió la validación y un deploy --dry-run a CI.
- Wrangler fijado en 4.169.0. El helper `scripts/media-worker-cli.mjs` conserva los logs en work/wrangler-logs, sin mover credenciales.

El empaquetado local con Wrangler queda impedido por el aislamiento de archivos de Windows: esbuild intenta inspeccionar directorios superiores y recibe acceso denegado. No se amplió el acceso a todo el disco para resolverlo. El empaquetado sí pasó en CI Linux: ejecución 46162454154, commit 1cbdd2a4459c55f45fc59e92b54545fa97d74b2d. El propietario renovó la sesión Cloudflare y se confirmó la cuenta esperada.

Para este despliegue se utilizó la API oficial de Cloudflare (multipart de módulo JavaScript), con la sesión OAuth de Wrangler en memoria, sin imprimir ni copiar sus credenciales al repositorio. TypeScript compiló el mismo index.ts ya validado, sin dependencias de ejecución ni bundling. Versión desplegada: d5f8a32d7d124fdf98acbe6e4ab0bfdf; SHA256 del JavaScript: 0f3ba859d684e603e152d8e11c5f26ceb8681b15998605f400e3e10eb51ff718.

URL: https://shirogram-media.jaredvalerio2006.workers.dev. Binding MEDIA_BUCKET -> shirogram; workers.dev habilitado, previews deshabilitados. No se activó un plan de pago. El dashboard Supabase confirmó la actualización de R2_PUBLIC_URL a esa dirección el 28 de noviembre de 2026, 16:02 UTC. No se modificaron claves R2 ni otras variables.

**Evidencia hospedada:** `scripts/check-media-worker.mjs` verificó JPEG HTTP 200 idéntico byte a byte al objeto R2 existente (31.999 bytes), Content-Type, nosniff, CORS, caché de cinco minutos, HEAD sin cuerpo, ETag/304, 404 sin caché para raíz/staging/objeto ausente, 405 para POST/PUT/DELETE dirigidos a un UUID inexistente y OPTIONS 204. No se intentó escribir o borrar objetos reales con esta comprobación.

El flujo normal de Pages subió una imagen técnica, finalizó su verificación en Edge y creó una publicación cuya imagen cargó desde el Worker a 2048 × 1536. Se observaron cinco imágenes cargadas: una nueva del Worker y cuatro anteriores de r2.dev (incluyendo avatar). La publicación «QA Fase 2.2 Worker R2 20261128 · publicación técnica temporal» se retiró mediante moderate bajo identidad staff, comprobando ID, caption y propietario. Limpieza pg_net 25: HTTP 200, removed=1. Cero filas técnicas restantes y HTTP 404 del JPEG retirado; las tres publicaciones reales se conservaron.

**Límites:** workers.dev permite continuar sin comprar dominio, pero Cloudflare recomienda un dominio propio para producción. Workers Free tiene una cuota separada de 100.000 peticiones diarias por cuenta; no equivale a las operaciones gratuitas mensuales de R2. Esta alternativa sirve para beta con tráfico acotado y no cierra todavía la preparación de lanzamiento público. La ruta pública anterior r2.dev sigue activa hasta validar y planificar la transición.

Las nuevas subidas ya usan el Worker. Las URLs guardadas antes del cambio permanecen en r2.dev y siguen funcionando. No se deshabilitará esa ruta hasta una transición separada y validada de todos sus consumidores. Para despliegues futuros desde una terminal sin la restricción local de esbuild: `node scripts/media-worker-cli.mjs deploy --config cloudflare/media-worker/wrangler.jsonc`. Comprobación hospedada: `node scripts/check-media-worker.mjs <origen-worker> <url-r2-de-una-imagen-existente>`. Reversión: restablecer R2_PUBLIC_URL a https://pub-3b60513006a14687840666548c0b69bb.r2.dev; esto solo afecta subidas futuras. Conservar el Worker para las URLs ya emitidas y no borrar imágenes para revertir.

Fuentes consultadas: https://developers.cloudflare.com/workers/configuration/routing/workers-dev/ ; https://developers.cloudflare.com/workers/platform/limits/ ; https://developers.cloudflare.com/r2/pricing/ ; https://cloudinary.com/documentation/developer_onboarding_faq_credits ; https://imagekit.io/plans/.

## 2.3 · Acceso público OAuth — recorrido funcional validado por el propietario

28 de noviembre de 2026. Revisión real de Google Auth Platform, proyecto SHIROGRAM:

- Audiencia externa en estado Prueba, dos testers. Publicar app aparece deshabilitado y pide completar la información de marca.
- Nombre de aplicación y contacto configurados; página principal, privacidad y condiciones vacías; sin logotipo. El propietario autorizó publicar «Administración de Shirogane Academy · jaredvalerio2006@gmail.com» como contacto.
- La pantalla Acceso a los datos no tiene scopes declarados. La petición efectiva de Supabase a Google, comprobada sin iniciar sesión ni registrar state, responde HTTP 302 y solicita `email profile`; usa prompt=select_account. No se solicitaron Gmail, Drive ni otros permisos sensibles.
- Cliente web: callback exacto https://hfizymxlkyanxuhezpta.supabase.co/auth/v1/callback; orígenes JavaScript solo localhost/127.0.0.1:5173. Falta declarar https://shirogram.pages.dev para alinear el cliente con el sitio publicado. El flujo actual de redirección de servidor ya funciona desde Pages.
- Supabase Site URL correcto https://shirogram.pages.dev; tres callbacks exactos: Pages y ambos orígenes locales. Sin comodines. No se modificaron secretos, clientes ni permisos durante la revisión.

Se añadieron /privacy y /terms, públicas incluso sin sesión/configuración, con enlaces desde login y normas. Describen datos de OAuth y personaje, URLs públicas de imágenes, límites del anonimato, moderación, incidencias, proveedores, sesión local y solicitud manual de eliminación por contacto. No se añadieron plazos de respuesta, borrado automático, una edad real mínima o garantías de cumplimiento que no estén definidas. La normativa oficial y su aceptación v2 se conservan.

Validación local: TypeScript/Vite aprobados, ocho pruebas existentes aprobadas; privacidad y condiciones navegables sin sesión en la compilación de producción. A 390 × 844 no se observó desbordamiento horizontal en ambas páginas ni en el login; enlaces y contacto comprobados. El servidor dev tropezó con el aislamiento local de esbuild; la comprobación visual se hizo con npm run preview en 127.0.0.1:4173.

Despliegue confirmado: commit 0c058a5735868a00068dce9517ea42d32bed5bbf; GitHub Actions 46163999797 aprobado y Cloudflare Pages 145f34e2-8597-439f-a6f8-c47e32da0f96 correcto. /privacy y /terms renderizados desde shirogram.pages.dev y contacto mailto comprobado. La primera visita coincidió con la propagación del despliegue y mostró la versión anterior; recargar después de completarse mostró las páginas nuevas.

El formulario de marca de Google quedó preparado, **sin guardar**, con página principal https://shirogram.pages.dev/, privacidad /privacy, condiciones /terms y dominio autorizado adicional shirogram.pages.dev. Desapareció la validación de dominio ausente y Guardar quedó habilitado. No se añadieron secretos ni un logo.

**Resultado posterior, confirmado por el propietario el 28 de noviembre:** publicó la app personalmente y confirmó audiencia «Usuarios externos» y estado «En producción». Después probó una cuenta que no está en testers y comunicó que todo funciona, incluida una publicación realizada con esa cuenta. Se acepta este recorrido como validación funcional de acceso público Google, alta de personaje y publicación, con evidencia reportada por el propietario; el agente no observó directamente esa sesión ni registró su correo o contenido. La cuenta y la publicación son contenido real y deben conservarse.

La publicación de audiencia no equivale a una verificación de marca por Google. Tampoco demuestra por sí sola que se hayan guardado los enlaces de marca, declarado scopes en la consola o añadido el origen JavaScript Pages: esas comprobaciones de configuración siguen pendientes de una revisión posterior, sin repetir el recorrido funcional ya aprobado. No es necesario ampliar los scopes efectivos email/profile para la prueba que ya funciona.

Referencias: https://supabase.com/docs/guides/auth/social-sign-in/auth-google ; https://supabase.com/docs/guides/auth/redirect-urls . El primer documento recomienda openid, userinfo.email y userinfo.profile como scopes básicos de la configuración de Google; la verificación de marca es un proceso separado.

## 2.4.a · Rechazos públicos y concurrencia pequeña — aprobado

28 de noviembre de 2026. Se ejecutó una única pasada de `node scripts/check-public-beta.mjs --run` sobre la beta publicada. El script fija seis comprobaciones de acceso y doce GET de una imagen existente, con máximo dos solicitudes simultáneas, pausas de 500 ms entre rondas y presupuesto total de imágenes de 2 MiB. Se detiene al fallar, no reintenta ni aumenta la concurrencia y no crea cuentas, publicaciones ni imágenes. Sin --run solo imprime instrucciones. No forma parte de pruebas remotas automáticas de CI.

| Comprobación | Resultado |
|---|---|
| Finalizar imagen sin sesión | HTTP 401 |
| Limpieza sin autorización | HTTP 401 |
| Limpieza con ticket inventado | HTTP 401 |
| Reserva con Origin ajeno | HTTP 403 |
| Consultar autor de confesión sin sesión | HTTP 401 |
| Preflight desde shirogram.pages.dev | HTTP 204, origen permitido exacto |
| GET del JPEG existente, 2 concurrentes | 12/12 HTTP 200, JPEG comprobado |

Lecturas de imagen: 383.988 bytes transferidos; mínimo 146 ms, mediana 174 ms, percentil muestral 95 y máximo 527 ms. Ventana de las rondas con pausas: 3.955 ms. Total de peticiones de la pasada: 18. Evidencia estructurada: validation/public-beta-2026-11-28.json. Solo se guardan metadatos técnicos; no se registran cuerpos de error, credenciales, URLs firmadas ni contenido de usuarios.

**Alcance de la evidencia:** tiempos de red del cliente desde una ubicación y solo doce muestras, sin perfil de carga sostenida ni mezcla de acciones sociales. La imagen se sirvió por Worker/R2; los rechazos de API no miden el rendimiento de consultas autenticadas de la base de datos. No se deduce un número de usuarios simultáneos, capacidad máxima ni garantía de disponibilidad.

Los controles restantes se resolvieron en 2.4.b, descrito a continuación. La muestra sigue sin permitir una estimación de capacidad de usuarios.

## 2.4.b · Caducidad, propiedad y respaldo — aprobado para el alcance acotado

28 de noviembre de 2026. Se preparó una herramienta local en scripts/media-qa y un servidor limitado a loopback. Compilación separada en work/media-qa-build; no forma parte del build normal ni de las rutas de Pages. Se utilizaron sesiones OAuth normales de mizternox y qa_shirogram_2 en orígenes locales distintos. No se extrajeron tokens del navegador ni se crearon credenciales administrativas.

**Propiedad:** mizternox reservó y subió un JPEG sintético de 16 × 16, 336 bytes, con PUT HTTP 200. Desde la sesión independiente del estudiante, finalize sobre ese UUID técnico devolvió HTTP 403 / Imagen no autorizada. La fila siguió pending y no se adjuntó a publicaciones o avatares.

**Caducidad genuina:** la primera comprobación desde el navegador no pudo leer la respuesta y se registró como inconclusa, no como aprobada. Se ajustó exclusivamente el diagnóstico local. Una segunda URL generada por la Edge, con vigencia de 300 segundos, permitió PUT HTTP 200. Tras esperar esos 300 segundos más cinco de margen, el PUT del mismo JPEG recibió HTTP 403 y el cuerpo de R2 identificó la caducidad. La URL no se alteró ni se sustituyó por una firma inventada.

Para leer ese rechazo sin depender de CORS, el servidor del mismo equipo acepta exclusivamente URLs de staging ya vencidas, del bucket y host exactos, con vigencia de 300 segundos y antigüedad acotada. Rechaza otros destinos, imágenes finales, URLs vigentes, origen ajeno y redirecciones; limita las comprobaciones a dos por proceso. Usa la URL vencida solo en memoria y devuelve únicamente HTTP/indicador de caducidad. No recibe tokens de Supabase ni registra peticiones. Prueba unitaria de los límites aprobada y tres rechazos HTTP del endpoint local comprobados sin reenviar solicitudes a R2.

**Consultas autenticadas:** se aprovechó la espera para seis lecturas de metadatos de posts con sesión estudiante (id/created_at, orden por fecha, limit 10), máximo dos simultáneas, sin reintentos. Las seis pasaron; 24 filas acumuladas, mínimo 287 ms, mediana 510 ms, máximo 848 ms. Solo se guardan cantidades y tiempos. No es el feed completo con relaciones, ni carga sostenida, ni una estimación de usuarios simultáneos.

**Lifecycle de respaldo:** solo existía la regla predeterminada de abortar multipart incompletos a siete días. Se añadió y se volvió a listar shirogram-staging-expire-2d: habilitada, prefijo staging/, expiración a dos días. Se conserva la regla anterior. No aplica a images/. Complementa la limpieza horaria de subidas abandonadas de más de 24 horas; no la reemplaza. No había filas pendientes/ready de más de 48 horas al configurarla. La configuración está verificada, pero no se observó el ciclo real de expiración del proveedor ni se envejecieron objetos reales para probarlo; R2 la ejecuta de forma asíncrona. Referencia: https://developers.cloudflare.com/r2/buckets/object-lifecycles/.

**Retirada técnica:** se comprobaron ambos UUID, propietario, tamaño, estado pending y ausencia de uso en post/avatar antes de marcarlos deleting. No había otros candidatos de limpieza. Petición pg_net 27: HTTP 200, removed=2; cero filas técnicas restantes. Se conservaron seis medios attached y cuatro publicaciones reales, incluida la cuenta nueva fuera de testers. No se crearon publicaciones durante este bloque. Pestañas técnicas cerradas y servidor local detenido.

Evidencia estructurada: validation/media-isolation-2026-11-28.json. Manual de ejecución: scripts/media-qa/README.md. CI compila la herramienta y comprueba el validador sin ejecutar pruebas remotas ni abrir un servidor. Durante el login de QA, la pantalla de Google mostró los enlaces correctos de privacidad y condiciones de Pages; esto confirma su presencia en ese recorrido, sin inferir verificación de marca u otros cambios del cliente.

## 2.5.a · Correo de incidencias — plantilla y adaptador preparados

El propietario eligió Resend y recibir avisos en jaredvalerio2006@gmail.com; creará la cuenta con ese correo. Módulo puro en functions/_shared, siete pruebas simuladas, validación TypeScript y ejemplo de correo sin envío. Agrupación horaria propuesta; no hay cola, cron, clave configurada ni envíos reales. El remitente de Resend sin dominio propio solo permite pruebas a la dirección de su cuenta; no confundir con envío de producción. Siguiente parte: configuración segura del proveedor y cola/planificador con frecuencia limitada. Véase INCIDENT-EMAIL.md.

## Siguientes bloques

1. **2.2 · Entrega de imágenes:** bloque de beta validado. Para apertura pública quedan dominio/ruta definitiva y transición de URLs antiguas; no confundirlo con una garantía de capacidad o disponibilidad.
2. **2.3 · Acceso público:** recorrido funcional aprobado por el propietario con cuenta fuera de testers y publicación real. Audiencia externa En producción según confirmación del propietario. Revisar posteriormente persistencia de enlaces de marca/configuración; no confundir publicación con verificación de marca.
3. **2.4 · Carga y casos negativos:** controles acotados 2.4.a/b aprobados: acceso, doce GET, seis consultas autenticadas, propiedad, caducidad real y configuración de lifecycle. No equivalen a dimensionamiento de capacidad ni a prueba sostenida de carga.
4. **2.5 · Correo de incidencias:** 2.5.a preparado y probado sin envío; continuar con la cuenta Resend, secretos y cola/planificador de 2.5.b. El panel funciona; el correo aún no está activo.

Cada bloque debe cerrarse con evidencia y respaldo en GitHub. No repetir comprobaciones aprobadas sin cambios o motivos concretos.
