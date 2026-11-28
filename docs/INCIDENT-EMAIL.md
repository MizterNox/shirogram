# Correo de incidencias · preparación por bloques

## 2.5.a · Plantilla y adaptador preparados

28 de noviembre de 2026. El propietario eligió crear una cuenta Resend con jaredvalerio2006@gmail.com y recibir allí los avisos. Propuesta de agrupación: un resumen por hora cuando haya novedades, con máximo 20 incidencias detalladas por correo. La programación y la selección de novedades todavía no están implementadas.

Se preparó supabase/functions/_shared/incident-email.ts, módulo puro que no lee secretos ni ejecuta acciones al importarse. No está conectado a la aplicación ni desplegado como Edge Function. Su envío requiere una llamada explícita, configuración enabled=true y una función de transporte; disabled, resumen vacío e incidencias de prueba no invocan al proveedor.

La plantilla de texto incluye referencia de incidencia, username del personaje, sección normalizada, operación, código técnico, repeticiones acumuladas y última aparición. El enlace al panel staff es fijo y requiere autenticación allí. No incorpora notas, mensajes originales, cuerpos de solicitudes/respuestas, fotos, texto de confesiones, correo del usuario afectado, archivos ni tokens. Rechaza metadatos inválidos y saltos de línea en campos de cabecera. Un ejemplo simulado sin envío está en validation/incident-email-preview.txt.

El adaptador se limita a https://api.resend.com/emails, no sigue redirecciones y aplica timeout de diez segundos. Emplea Idempotency-Key basada en el UUID del resumen. Distingue HTTP 429/5xx y fallos de transporte como reintentables; los errores de configuración y HTTP 4xx restantes requieren revisión. Solo devuelve códigos seguros e ID del proveedor, sin registrar errores originales ni credenciales. No hay bucle de reintentos implementado. Accepted significa aceptación por la API, no entrega al buzón.

Siete pruebas locales, todas con transporte simulado, cubren metadatos permitidos, omisión de datos privados, disabled/vacíos/pruebas sin envío, validaciones y cabeceras, tamaño del resumen, contrato de la API/idempotencia y clasificación segura de fallos. Se agregó comprobación TypeScript y ambas comprobaciones a CI. No se realizaron solicitudes reales a Resend ni cambios de base de datos.

## Cuenta y remitente

El plan gratuito de Resend consultado incluye 100 correos diarios y 3.000 mensuales, compartidos con otros envíos/recepciones de la cuenta. No se ha activado ningún plan ni creado credenciales. La regla de un resumen por hora es una propuesta para contener volumen, no una cuota ya aplicada.

Sin dominio propio, onboarding@resend.dev solo permite pruebas al correo asociado a la cuenta Resend. Para un remitente propio de producción hay que verificar un dominio; shirogram.pages.dev no es un dominio administrable por el propietario para añadir registros DNS. No se presentará el envío de prueba como una configuración definitiva de producción.

## Siguiente bloque · 2.5.b

1. Confirmar cuenta Resend disponible. Configurar la clave con alcance de envío en secretos de Supabase, nunca en el frontend, chat o repositorio.
2. Implementar snapshot/cola privada y autorización del planificador; solo backend puede leer el resumen y cambiar su estado. Los estudiantes no pueden disparar envíos ni elegir destinatario. Aplicar agrupación, exclusión de pruebas/resueltas y límite de frecuencia.
3. Conservar contenido inmutable e ID del resumen al reintentar. Resend conserva idempotencia durante 24 horas; limitar los reintentos a esa ventana y evitar prometer entrega exactamente una vez ante fallos prolongados.
4. Preparar una prueba de correo con contenido simulado y confirmar recepción con el propietario. No enviar incidencias reales al proveedor antes de configurar y validar destinatario/remitente.
5. Actualizar la información de privacidad al incorporar Resend como proveedor activo. Activar el cron únicamente tras la validación; incluir desactivación y seguimiento de fallos sin crear nuevas incidencias en bucle.

Fuentes oficiales consultadas: https://resend.com/docs/knowledge-base/account-quotas-and-limits ; https://resend.com/docs/knowledge-base/403-error-resend-dev-domain ; https://resend.com/docs/api-reference/emails/send-email ; https://resend.com/docs/dashboard/emails/idempotency-keys .
