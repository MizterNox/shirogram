# Diagnóstico local de medios

Herramienta manual de QA del proyecto. No está enlazada desde la aplicación ni incluida en el build normal de Pages. Utiliza únicamente la clave pública y las sesiones OAuth normales del usuario; no proporciona acceso administrativo ni exporta credenciales. Las acciones disponibles se limitan a reservar/subir un medio técnico, probar su URL después de caducar e intentar finalizar un ID técnico desde otro personaje.

Desde la raíz del proyecto:

```cmd
node node_modules/vite/bin/vite.js build --config scripts/media-qa/vite.config.mjs --configLoader runner
node scripts/serve-media-qa.mjs
```

El puerto 5173 debe estar libre. El servidor escucha en loopback, acepta solo Host localhost:5173 o 127.0.0.1:5173, sirve la compilación de work/media-qa-build y no registra peticiones. No subir esa carpeta al hosting público. Parar el proceso al terminar.

1. Abrir http://127.0.0.1:5173 y acceder como el propietario del medio técnico mediante Google. El callback /auth/callback ya debe estar permitido en Supabase.
2. Reservar y subir el JPEG sintético de 16 × 16. Anotar únicamente el UUID mostrado; nunca copiar la URL firmada ni el token de sesión. El PUT inicial debe responder HTTP 200.
3. Abrir http://localhost:5173 con otro personaje. Introducir ese UUID y comprobar HTTP 403 / Imagen no autorizada. No usar IDs de publicaciones o medios reales.
4. Mantener abierta la primera pestaña durante 300 segundos más cinco de margen, sin recargarla. El botón de caducidad se habilita al terminar. Envía únicamente la URL ya vencida al servidor del mismo origen local; este valida host/bucket/prefijo staging, vigencia exacta de 300 segundos y caducidad antes de emitir un PUT del mismo JPEG técnico. Devuelve solo HTTP y un indicador de caducidad, sin el cuerpo ni credenciales. Se limita a dos comprobaciones por proceso y no acepta redirecciones, otros destinos, imágenes publicadas ni URLs vigentes. Evita depender de que el navegador pueda leer errores de R2 sujetos a CORS. Debe mostrar HTTP 403 y que R2 identifica caducidad. Un error de transporte o una firma inventada no cuenta como aprobación.
5. Verificar en la base que el medio sigue pending, pertenece a la cuenta de prueba y no está adjunto. Retirar solo ese ID técnico mediante el flujo de limpieza existente y comprobar que desaparece. Conservar las cuentas y contenido reales.

El servidor crea el JPEG en el directorio de build; la URL firmada se conserva en memoria de la página y, una vez vencida, se usa en memoria del servidor local exclusivamente para esa comprobación. No se envían tokens de Supabase al servidor local. La limpieza no se activa desde esta herramienta. Cambiar localhost por 127.0.0.1 separa las sesiones por origen sin extraer tokens de otras pestañas.

El tercer botón realiza seis consultas autenticadas de metadatos de publicaciones (id/created_at, limit 10), máximo dos simultáneas y sin reintentos. Muestra cantidades y tiempos, nunca contenido o IDs devueltos. No representa carga sostenida ni estimación de usuarios simultáneos. No se ejecuta por CI.

## Respaldo de staging

Regla hospedada revisada el 28 de noviembre de 2026: shirogram-staging-expire-2d, prefijo staging/, expiración a dos días. Complementa la limpieza horaria de la aplicación para subidas abandonadas de más de 24 horas. No alcanza images/ ni reemplaza la regla predeterminada de multipart a siete días.

Inspección sin cambios:

```cmd
node scripts/media-worker-cli.mjs r2 bucket lifecycle list shirogram --config cloudflare/media-worker/wrangler.jsonc
```

La inspección de una regla configurada no demuestra que el proveedor haya ejecutado su expiración: esa ejecución depende del ciclo de lifecycle de R2. No envejecer ni borrar objetos reales para probarla.
