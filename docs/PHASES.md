# Estado por fases · SHIROGRAM

Sitio publicado: https://shirogram.pages.dev

| Fase | Resultado | Validación |
|---|---|---|
| Base y seguridad | Completada | SQL/RLS/triggers y autoría privada; 15 pruebas PostgreSQL y prueba transaccional hospedada |
| Acceso y perfiles | Google y onboarding reales validados | Perfil real y sesión desde localhost y Pages; Discord habilitado, prueba pendiente |
| Red social y R2 | Subidas reales completadas | Publicación e imagen visible en Inicio y Perfil; comentarios; like/unlike Realtime entre dos pestañas de la misma cuenta |
| Moderación | Código y permisos comprobados | Pruebas SQL aprobadas; alta inicial de staff y validación UI pendientes |
| Cloudflare Pages | Publicado y validado | HTTPS, rutas profundas, Google OAuth y subida R2 desde shirogram.pages.dev |
| Preparación de lanzamiento | Pendiente | Limpieza automática, dos cuentas, Discord, fotos grandes, normas oficiales y dominio de imágenes |

## Evidencia

- [Prueba real de R2 y funciones sociales](R2-VALIDATION.md).
- [Despliegue e integración Pages](PAGES-DEPLOYMENT.md).
- [Corrección de relaciones de API y mensajes de subida](FIXES.md).
- [Criterios de aceptación](ACCEPTANCE.md).

Las publicaciones técnicas se retiraron del feed; sus objetos están en cola de limpieza. No se han guardado secretos de servidor en GitHub ni en el frontend. Publicado no significa que todas las pruebas de lanzamiento estén completas.
