# Corrección de errores detectados en la prueba real

## Inicio y perfil

La API detectaba varias relaciones posibles entre posts y profiles (relación directa y relaciones a través de tablas de interacción). Se especifica posts_profile_id_fkey en el feed y en la cuadrícula de perfil. Likes, comentarios y seguidores también usan sus relaciones explícitas.

Validado en el navegador con una sesión real: inicio sin publicaciones, perfil mizternox sin publicaciones y actividad vacía, todos sin alertas de error. No se modificó el borrador abierto en Publicar.

## Publicación de imágenes

Los logs de la Edge Function confirmaron que falta R2_ACCESS_KEY_ID. La configuración R2 estaba pendiente; no hay credenciales inventadas ni almacenamiento alternativo.

La función comprueba todos los ajustes R2 antes de reservar una subida y responde 503 con un mensaje en español cuando el almacenamiento no está configurado. El frontend extrae el mensaje JSON real de FunctionsHttpError en vez de mostrar solamente el error genérico de HTTP.

Se añadieron pruebas con Response real para mensajes JSON, errores de red y respuestas no JSON. TypeScript y build aprobados. La publicación real continúa pendiente de configurar R2 y validar PUT/finalización.
