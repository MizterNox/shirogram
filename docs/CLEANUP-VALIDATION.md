# Limpieza automática de R2: validada

27 de noviembre de 2026. Migración scheduled_media_cleanup aplicada y función media versión 5 desplegada.

## Comportamiento

La tarea shirogram-media-cleanup está activa con horario `17 * * * *`: una vez por hora, al minuto 17. PostgreSQL pg_cron ejecuta private.enqueue_media_cleanup y pg_net llama por HTTPS a la Edge Function.

Cada petición genera una autorización aleatoria de un solo uso, con caducidad de cinco minutos. Solo se guarda su hash en private.cleanup_tickets. La función de consumo solo admite service_role; los clientes anon y authenticated no pueden ejecutarla. No hace falta CLEANUP_SECRET ni copiar claves de servidor a otro servicio.

La selección incluye objetos deleting y subidas pending/ready con más de 24 horas. Excluye attached. Cada lote procesa hasta 100 medios. Si falla una eliminación, la fila queda en cola para la siguiente ejecución. También se intenta retirar el JPEG determinista de una finalización interrumpida antes de actualizar la base.

## Evidencia

- Petición real inicial: HTTP 200, `{"removed":3}`. Retiró los tres medios técnicos de moderación/publicación.
- Se conservó una subida pending reciente.
- Dos URLs de imágenes técnicas consultadas por HEAD devolvieron 404.
- Ejecución real de pg_cron a las 20:56 UTC (15:56 Bogotá): succeeded; respuesta HTTP 200, `{"removed":0}`. Se usó temporalmente frecuencia de un minuto para comprobar el disparo y se dejó después el horario definitivo de una hora.
- Llamada sin autorización: HTTP 401.
- Pruebas de base de datos: 17 aprobadas, incluyendo permisos, caducidad, consumo único y conservación de medios attached.
- Build TypeScript/Vite aprobado.

## Operación

Instalar en otro entorno: aplicar las migraciones, desplegar media y adaptar el hostname de supabase/admin/schedule_media_cleanup.sql.

```sql
-- Estado y últimas ejecuciones (pg_cron solo confirma el envío HTTP).
select jobname, schedule, active from cron.job
where jobname = 'shirogram-media-cleanup';
select status, start_time, end_time from cron.job_run_details
where jobid = (select jobid from cron.job where jobname='shirogram-media-cleanup')
order by start_time desc limit 10;
-- Confirmar también el resultado de la Edge Function.
select id, status_code, timed_out, error_msg, content
from net._http_response order by id desc limit 10;
-- Pausar sin borrar objetos ni historial.
select cron.alter_job(
 (select jobid from cron.job where jobname='shirogram-media-cleanup'),
 active := false
);
```

La regla lifecycle de respaldo para staging/ sigue pendiente. La limpieza programada cubre los medios registrados; no sustituye inventariar objetos ajenos a este flujo. El borrado en R2 tampoco retira copias ya descargadas ni purga automáticamente cachés externas.

Advisors revisado: la nueva RPC de autorización no está expuesta a usuarios. Se mantienen avisos conocidos sobre RPC SECURITY DEFINER con controles internos y tablas privadas sin políticas (denegación intencionada). Referencias: [programación de funciones](https://supabase.com/docs/guides/functions/schedule-functions), [aviso de RPC privilegiadas](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable), [RLS sin políticas](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy). El aviso previo de protección de contraseñas filtradas también continúa; el MVP usa OAuth.
