# Punto de continuación de la Fase 1

## Bloque móvil: 27 de noviembre de 2026

- Recorridos en Pages a 390 × 844: Inicio, búsqueda de personajes, Publicar, Actividad, Perfil, edición/cancelación y acceso al panel staff.
- Se corrigió la tarjeta de estudiante destacado, que se ocultaba por debajo de 1150 px: ahora aparece encima del feed en pantallas pequeñas.
- Se añadió Cerrar sesión al encabezado móvil.
- Compilación TypeScript/Vite aprobada y correcciones inspeccionadas localmente con sesión Google real.
- Seis vistas recorridas a 320 × 740 sin desbordamiento horizontal. Se verificó carga de perfil, resultados de búsqueda y estado vacío de actividad. No representa una prueba exhaustiva de todas las acciones ni de todos los dispositivos.
- La publicación real «Wasaa» pertenece al usuario: no modificar ni retirar durante las pruebas.

## Orden de continuación

Último control: la aceptación real de mizternox sigue en 2026-11-v1; en el navegador de Codex la casilla v2 continúa desmarcada. No se detectó error visible de guardado. Antes de hacer subidas con esa cuenta, el propietario debe marcar la casilla y pulsar Entrar a la academia en la web publicada.

Pruebas de imágenes ampliadas: 6 aprobadas, incluyendo imagen sintética de 4000 × 3000 (12 MP) convertida a 2048 × 1536 con proporción y menor tamaño. Prueba local; no mide memoria ni CPU de la Edge Function hospedada y no sustituye fotos complejas reales.

1. Comprobar Discord mediante login real. Puede requerir intervención del propietario; nunca pedir contraseñas en el chat.
2. Dos cuentas independientes: seguir/dejar de seguir, likes Realtime, comentarios, actividad y bloqueo del panel para estudiante.
3. Fotos grandes en Edge y casos negativos de subidas. Usar archivos de prueba separados del contenido del usuario.
4. Normas oficiales ya integradas desde Normas.txt: versión 2026-11-v2, copia exacta y pruebas aprobadas. El propietario debe completar la nueva aceptación en navegador; no hacerlo en su nombre. Véase RULES-VALIDATION.md.
5. Revisar lifecycle staging/ y acceso a imágenes para lanzamiento; actualmente se usa r2.dev y ya funciona limpieza cada hora.
6. Reconciliar ACCEPTANCE.md y PHASES.md; registrar resultados concretos. Los avisos centralizados de errores se dejan al final por petición del propietario.

## Imágenes y cuotas

R2 ya está integrado. Cada subida admite hasta 8 MiB en el servidor y cliente; se valida y convierte a JPEG con lado máximo 2048 px antes de publicarla. La limpieza retira medios eliminados y subidas abandonadas de más de 24 horas.

R2 Standard incluye 10 GB-mes por cuenta; no es una bolsa de 10 GB nueva y acumulable cada mes. El excedente cuesta actualmente USD 0,015 por GB-mes, más operaciones que excedan la franquicia. Un promedio de 500 KB por foto equivale aproximadamente a 20.000 fotos en 10 GB; es una estimación, no un tamaño garantizado. No se activó ningún plan de pago adicional.

Fuentes: https://developers.cloudflare.com/r2/pricing/ y https://developers.cloudflare.com/r2/platform/limits/.

El agente no puede cambiar de cuota de cinco horas a semanal. Los avances se guardan por bloques para facilitar la continuación; dividir el trabajo no garantiza un consumo concreto.
