# Estado por fases · SHIROGRAM

Sitio publicado: https://shirogram.pages.dev

| Fase | Resultado | Validación |
|---|---|---|
| Base y seguridad | Completada | SQL/RLS/triggers y autoría privada; 18 pruebas PostgreSQL y prueba transaccional hospedada |
| Acceso y perfiles | Google, Discord y onboarding reales validados | Ambos proveedores vinculados al mismo perfil mizternox; prueba con segunda cuenta pendiente |
| Red social y R2 | Subidas reales completadas | Publicación e imagen visible en Inicio y Perfil; comentarios; like/unlike Realtime entre dos pestañas de la misma cuenta |
| Moderación | Staff mizternox configurado | Reporte, autoría privada, resolver, verificar y destacar comprobados desde Pages; borrado mediante RPC bajo identidad staff y confirmación/cancelación desde UI |
| Cloudflare Pages | Publicado y validado | HTTPS, rutas profundas, Google OAuth y subida R2 desde shirogram.pages.dev |
| Limpieza de R2 | Programada y validada | Tres medios retirados; ejecución real de cron y Edge HTTP 200; autorizaciones temporales de un solo uso |
| Normativa oficial | Integrada y aceptada | Documento íntegro, lectura móvil, pruebas SQL y aceptación real v2 de mizternox desde navegador con autorización del propietario |
| Preparación de lanzamiento | Pendiente | Dos cuentas, Discord, acciones móviles restantes, fotos grandes, lifecycle de respaldo y dominio de imágenes |

## Evidencia

- [Prueba real de R2 y funciones sociales](R2-VALIDATION.md).
- [Despliegue e integración Pages](PAGES-DEPLOYMENT.md).
- [Corrección de relaciones de API y mensajes de subida](FIXES.md).
- [Validación del panel staff](STAFF-VALIDATION.md).
- [Limpieza programada y operación](CLEANUP-VALIDATION.md).
- [Normas oficiales y nueva aceptación](RULES-VALIDATION.md).
- [Imágenes de 12 MP y rechazos en entorno real](IMAGE-HOSTED-VALIDATION.md).
- [Punto de continuación del lanzamiento](LAUNCH-CHECKPOINT.md).
- [Criterios de aceptación](ACCEPTANCE.md).

Las publicaciones técnicas y sus imágenes se retiraron. No se han guardado secretos de servidor en GitHub ni en el frontend. Publicado no significa que todas las pruebas de lanzamiento estén completas.
