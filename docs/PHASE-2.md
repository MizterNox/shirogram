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

## Siguientes bloques

1. **2.2 · Entrega de imágenes:** el propietario confirmó que por ahora solo tiene shirogram.pages.dev. No hay dominio propio para conectar a R2. Revisar una alternativa apta para producción sin comprar dominio, con sus límites; no activar costes ni cambiar URLs de imágenes existentes sin validación.
2. **2.3 · Acceso público:** revisar audiencia Google y configuración de OAuth. Mantener testers hasta realizar el cambio de apertura correspondiente.
3. **2.4 · Carga y casos negativos:** prueba acotada y autorizada, concurrencia, firma vencida, objeto ajeno y lifecycle de respaldo. No lanzar carga masiva sobre el proyecto compartido.
4. **2.5 · Correo de incidencias:** proveedor, remitente verificado, destinatario y frecuencia. El panel funciona; el envío sigue sin configurar.

Cada bloque debe cerrarse con evidencia y respaldo en GitHub. No repetir comprobaciones aprobadas sin cambios o motivos concretos.
