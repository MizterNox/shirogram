# Integración R2 validada

Fecha: 27 de noviembre de 2026.

- Google OAuth y onboarding completados por el propietario. Discord está habilitado; falta probar su recorrido completo.
- Bucket R2 shirogram conectado con secretos guardados directamente en Supabase.
- PUT firmado, validación, saneamiento y creación de publicación probados desde la interfaz con una imagen técnica de 16×16.
- La imagen se sirvió desde R2 como JPEG y se verificó cargada (naturalWidth/naturalHeight 16×16).
- Publicación visible en Inicio y en la cuadrícula del perfil.
- Like y retirada sincronizados con Realtime entre dos pestañas, sin recargar y usando la misma cuenta. La prueba con dos cuentas diferentes sigue pendiente.
- Comentario insertado y eliminado desde la interfaz.
- Publicación técnica retirada de la base. Actualización: el objeto R2 se eliminó mediante la limpieza programada validada; véase CLEANUP-VALIDATION.md. No se guardaron secretos de servidor en GitHub.

Pendientes antes del lanzamiento: fotos grandes y consumo de recursos en Edge Functions; pruebas entre dos cuentas; regla de ciclo de vida staging/ de respaldo; dominio de imágenes de producción; login Discord y normas oficiales del servidor. Pages, OAuth Google, panel staff y limpieza automática ya tienen validaciones separadas en docs/PHASES.md.

La URL r2.dev se utiliza para pruebas; requiere sustituirse por un dominio personalizado para producción.
