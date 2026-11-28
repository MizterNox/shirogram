# Estado por fases · SHIROGRAM

Sitio publicado: https://shirogram.pages.dev

Fase 2 iniciada por bloques: [plan y evidencia](PHASE-2.md). Bloque 2.1: imagen compleja de 12 MP y 7,62 MB procesada localmente y publicada correctamente por Edge/R2; archivos técnicos retirados. Los recursos medidos localmente no representan el consumo hospedado.

El alcance funcional del MVP de la Fase 1 está implementado y los recorridos principales se validaron con dos cuentas reales. Estado: beta controlada; todavía no es una declaración de preparación para apertura pública o carga elevada.

| Fase | Resultado | Validación |
|---|---|---|
| Base y seguridad | Completada | SQL/RLS/triggers y autoría privada; 22 pruebas PostgreSQL y pruebas transaccionales hospedadas |
| Acceso y perfiles | Google, Discord y onboarding reales validados | mizternox como staff y qa_shirogram_2 como estudiante; perfiles independientes y normas v2 |
| Red social y R2 | Recorridos entre dos cuentas aprobados | Subidas reales, comentarios, seguir/dejar de seguir, actividad y like/unlike Realtime entre identidades diferentes |
| Moderación | Validada entre cuentas | Reportar, resolver, consultar autor anónimo, verificar, destacar y borrado final autorizado desde UI; permisos del estudiante comprobados |
| Cloudflare Pages | Publicado y validado | HTTPS, rutas profundas, Google OAuth y subida R2 desde shirogram.pages.dev |
| Limpieza de R2 | Programada y validada | Tres medios retirados; ejecución real de cron y Edge HTTP 200; autorizaciones temporales de un solo uso |
| Normativa oficial | Integrada y aceptada | Documento íntegro, lectura móvil, pruebas SQL y aceptación real v2 de mizternox desde navegador con autorización del propietario |
| Preparación para apertura pública | Pendiente | Dominio de imágenes para producción, Google fuera de testers cuando corresponda, lifecycle de respaldo, medición de carga y fotografías complejas |
| Incidencias técnicas | Implementadas en panel staff | Usuario, pantalla, operación, código, fechas, repeticiones, estados y nota de solución; aviso cada 30 s, acceso privado, prueba real aprobada. Correo diferido por petición del propietario |

## Evidencia

- [Prueba real de R2 y funciones sociales](R2-VALIDATION.md).
- [Despliegue e integración Pages](PAGES-DEPLOYMENT.md).
- [Corrección de relaciones de API y mensajes de subida](FIXES.md).
- [Validación del panel staff](STAFF-VALIDATION.md).
- [Limpieza programada y operación](CLEANUP-VALIDATION.md).
- [Normas oficiales y nueva aceptación](RULES-VALIDATION.md).
- [Imágenes de 12 MP y rechazos en entorno real](IMAGE-HOSTED-VALIDATION.md).
- [Pruebas reales entre cuentas](TWO-ACCOUNT-VALIDATION.md).
- [Incidencias y límites de captura](INCIDENTS.md).
- [Punto de continuación del lanzamiento](LAUNCH-CHECKPOINT.md).
- [Criterios de aceptación](ACCEPTANCE.md).

Las publicaciones técnicas y sus imágenes se retiraron. No se han guardado secretos de servidor en GitHub ni en el frontend. Publicado no significa que todas las pruebas de lanzamiento estén completas.
