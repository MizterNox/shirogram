# Integración R2 validada

Fecha: 27 de noviembre de 2026.

- Google OAuth y onboarding completados por el propietario. Discord está habilitado; falta probar su recorrido completo.
- Bucket R2 shirogram conectado con secretos guardados directamente en Supabase.
- PUT firmado, validación, saneamiento y creación de publicación probados desde la interfaz con una imagen técnica de 16×16.
- La imagen se sirvió desde R2 como JPEG y se verificó cargada (naturalWidth/naturalHeight 16×16).
- Publicación visible en Inicio y en la cuadrícula del perfil.
- Like y retirada sincronizados con Realtime entre dos pestañas, sin recargar y usando la misma cuenta. La prueba con dos cuentas diferentes sigue pendiente.
- Comentario insertado y eliminado desde la interfaz.
- Publicación técnica retirada de la base; el objeto R2 queda marcado deleting para el proceso de limpieza. Falta configurar CLEANUP_SECRET y el programador de limpieza. No se accedió a secretos desde las herramientas ni se guardaron en GitHub.

Pendientes antes del lanzamiento: fotos grandes y consumo de recursos en Edge Functions; pruebas entre dos cuentas; moderación desde UI con el primer staff; regla de ciclo de vida staging/ y limpieza programada; dominio de imágenes de producción; Cloudflare Pages y redirects definitivos; normas oficiales del servidor.

La URL r2.dev se utiliza para pruebas; requiere sustituirse por un dominio personalizado para producción.
