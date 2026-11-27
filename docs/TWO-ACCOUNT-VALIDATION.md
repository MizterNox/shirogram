# Validación con dos cuentas reales · 27 de noviembre de 2026

Sesión principal en Pages: mizternox, staff, acceso Discord vinculado también con Google. Segunda sesión en localhost: qa_shirogram_2, Estudiante de prueba, 17 años, 2-B, rol student; Google independiente autorizado como tester por el propietario. Ambas aceptaron normas v2. No se copiaron JWT, contraseñas ni secretos a las herramientas o al repositorio.

## Recorridos aprobados

- Onboarding real de la segunda cuenta; navegación móvil sin acceso staff en el menú. Abrir /staff directamente mostró «Acceso exclusivo para staff».
- Publicación técnica pública desde la cuenta staff, usando imagen real de prueba en R2.
- Like y retirada desde estudiante: ambos cambios se reflejaron en la pestaña staff sin recargar, mediante Realtime.
- Comentario desde estudiante y lectura del mismo comentario en la cuenta staff.
- Seguir y dejar de seguir a mizternox; botón y contador de seguidores actualizados.
- Actividad de mizternox mostró nuevo seguidor, comentario y like del estudiante.
- Reporte enviado por estudiante, recibido y resuelto desde el panel staff.
- Confesión publicada por estudiante: tarjeta pública sin autor; no apareció en la cuadrícula pública del personaje. Staff consultó la autoría privada y obtuvo @qa_shirogram_2.
- Verificar y destacar al estudiante: insignia en el perfil y tarjeta destacada en el feed; ambos estados se retiraron al terminar.
- Borrado final desde los botones del panel para las dos publicaciones técnicas, con confirmación explícita del propietario. Las dos operaciones quedaron en moderation_log y desaparecieron del feed.

## Permisos en Supabase hospedado

Prueba transaccional con rol authenticated e identidad de la segunda cuenta, seguida de ROLLBACK: se rechazaron moderate, staff_author, la autoasignación de verificación y la lectura de private.post_authors. La edición del perfil ajeno afectó cero filas. Complementa las 18 pruebas PostgreSQL locales; no sustituye una auditoría externa de seguridad.

## Estado final comprobado

- Solo quedó la publicación real «Wasaa», sin modificar.
- Cero comentarios, seguimientos o publicaciones técnicas restantes de esta prueba.
- Verificación y destacado del estudiante en false.
- Limpieza R2 real: HTTP 200, removed=2; cero filas de los dos medios técnicos restantes.
- Se conserva qa_shirogram_2 como cuenta estudiante de pruebas, con autorización OAuth real. No se eliminó la cuenta de Google ni el usuario de Supabase.

Se probaron dos identidades y dos sesiones. Esto no constituye una prueba de carga ni garantiza un número de usuarios simultáneos.
