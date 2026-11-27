# Moderación: validación del 27 de noviembre de 2026

Primera cuenta staff: **mizternox**, seleccionada por el propietario. Alta inicial registrada en moderation_log.

## Navegador en https://shirogram.pages.dev

- Panel staff visible para la cuenta asignada.
- Publicación anónima técnica subida desde Pages: el feed mostró «Confesión Anónima 🎐» sin enlace al autor.
- Reporte enviado desde el feed y visible en el panel.
- Consultar autor mostró «Autor privado: @mizternox».
- Resolver retiró el reporte de pendientes y generó la entrada resolve_report.
- Verificar y quitar verificación funcionaron sobre un personaje temporal; la insignia se reflejó en la interfaz.
- Destacar y quitar destacado funcionaron sobre el mismo personaje temporal.
- Eliminar publicación mostró confirmación; Cancelar conservó la publicación. La ejecución final de borrado se comprobó mediante la función SQL moderate bajo el rol authenticated y la identidad del staff; no se pulsó la confirmación final en el navegador.
- Al recargar, se vio delete_post en la auditoría, sin reportes pendientes ni publicación técnica en el feed.

Se retiró el personaje temporal y se restauraron sus estados antes de borrarlo. No se asignó verificación ni destacado a la cuenta real durante estas pruebas. Las imágenes técnicas se eliminaron mediante la limpieza real de R2.

## Permisos

En esta comprobación inicial se aprobaron 17 pruebas PostgreSQL. Actualización: 18 pruebas locales aprobadas y recorrido con dos cuentas reales, incluyendo estudiante, completado en TWO-ACCOUNT-VALIDATION.md. También se validó el borrado final desde navegador con confirmación del propietario; las limitaciones históricas descritas arriba corresponden al recorrido inicial.
