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

## 2.2 · Entrega de imágenes — preparado; despliegue pendiente

28 de noviembre de 2026. Se compararon R2, Cloudinary e ImageKit. El propietario indicó continuar después de recomendar mantener R2, ya integrado. No hay dominio propio. Se preparó un Worker `shirogram-media` con binding al bucket existente `shirogram`, disponible mediante workers.dev cuando se despliegue.

- Solo permite GET/HEAD/OPTIONS sobre `images/<uuid>.jpg`; bloquea staging, listado y métodos de escritura.
- Entrega el cuerpo como stream, fuerza JPEG/nosniff, permite CORS público y limita la caché del navegador a cinco minutos. Soporta ETag/304.
- No modifica la carga firmada ni la verificación de imágenes en Edge. No cambia por sí mismo las URLs de publicaciones anteriores.
- Cinco pruebas locales del handler y comprobación TypeScript aprobadas. Se añadió la validación y un deploy --dry-run a CI.
- Wrangler fijado en 4.169.0. El helper `scripts/media-worker-cli.mjs` conserva los logs en work/wrangler-logs, sin mover credenciales.

El empaquetado local con Wrangler queda impedido por el aislamiento de archivos de Windows: esbuild intenta inspeccionar directorios superiores y recibe acceso denegado. No se amplió el acceso a todo el disco para resolverlo. El empaquetado se valida también en CI Linux. La sesión Cloudflare de la CLI está caducada y necesita renovación antes del despliegue real. No se ha desplegado el Worker ni cambiado R2_PUBLIC_URL, datos de usuarios o URLs existentes.

**Límites:** workers.dev permite continuar sin comprar dominio, pero Cloudflare recomienda un dominio propio para producción. Workers Free tiene una cuota separada de 100.000 peticiones diarias por cuenta; no equivale a las operaciones gratuitas mensuales de R2. Esta alternativa sirve para beta con tráfico acotado y no cierra todavía la preparación de lanzamiento público. La ruta pública anterior r2.dev sigue activa hasta validar y planificar la transición.

Continuación: renovar sesión mediante `node scripts/media-worker-cli.mjs login`, verificar cuenta, desplegar con `node scripts/media-worker-cli.mjs deploy --config cloudflare/media-worker/wrangler.jsonc`, probar un JPEG existente, HEAD/304, ausencia, staging y rechazo de escritura. Solo entonces configurar la nueva URL pública de las futuras subidas y planificar la compatibilidad de las imágenes antiguas.

Fuentes consultadas: https://developers.cloudflare.com/workers/configuration/routing/workers-dev/ ; https://developers.cloudflare.com/workers/platform/limits/ ; https://developers.cloudflare.com/r2/pricing/ ; https://cloudinary.com/documentation/developer_onboarding_faq_credits ; https://imagekit.io/plans/.

## Siguientes bloques

1. **2.2 · Entrega de imágenes:** terminar el despliegue y validación del Worker descrito arriba. No activar planes de pago ni cambiar URLs antes de validarlo.
2. **2.3 · Acceso público:** revisar audiencia Google y configuración de OAuth. Mantener testers hasta realizar el cambio de apertura correspondiente.
3. **2.4 · Carga y casos negativos:** prueba acotada y autorizada, concurrencia, firma vencida, objeto ajeno y lifecycle de respaldo. No lanzar carga masiva sobre el proyecto compartido.
4. **2.5 · Correo de incidencias:** proveedor, remitente verificado, destinatario y frecuencia. El panel funciona; el envío sigue sin configurar.

Cada bloque debe cerrarse con evidencia y respaldo en GitHub. No repetir comprobaciones aprobadas sin cambios o motivos concretos.
