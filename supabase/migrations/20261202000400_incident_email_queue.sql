-- SHIROGRAM · Bloque 2.5.b: cola inmutable, tickets de un solo uso y programador horario para correo de incidencias (Resend).

create table if not exists private.incident_mail_tickets (
  token_hash bytea primary key,
  expires_at timestamptz not null,
  consumed_at timestamptz
);

create table if not exists private.incident_digests (
  id uuid primary key default gen_random_uuid(),
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'abandoned')),
  attempts int not null default 0,
  provider_id text,
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  next_retry_at timestamptz
);

create index if not exists incident_digests_status_idx
  on private.incident_digests(status, created_at desc);

create table if not exists private.incident_mail_state (
  id smallint primary key check (id = 1),
  last_notified_at timestamptz not null default '1970-01-01T00:00:00Z'::timestamptz,
  last_digest_at timestamptz
);

insert into private.incident_mail_state(id) values (1) on conflict (id) do nothing;

alter table private.incident_mail_tickets enable row level security;
alter table private.incident_digests enable row level security;
alter table private.incident_mail_state enable row level security;

revoke all on private.incident_mail_tickets, private.incident_digests, private.incident_mail_state
  from public, anon, authenticated, service_role;

create or replace function public.incident_mail_authorize(p_token text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then
    return false;
  end if;
  update private.incident_mail_tickets
    set consumed_at = clock_timestamp()
    where token_hash = sha256(convert_to(p_token, 'UTF8'))
      and consumed_at is null
      and expires_at > clock_timestamp();
  get diagnostics changed = row_count;
  return changed = 1;
end;
$$;

create or replace function public.incident_mail_claim()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  st private.incident_mail_state;
  retry_row private.incident_digests;
  items jsonb;
  digest_id uuid := gen_random_uuid();
  snap jsonb;
begin
  select * into st from private.incident_mail_state where id = 1 for update;

  -- 1. Reintentar un resumen fallido dentro de la ventana de idempotencia de 24 horas de Resend
  select * into retry_row
  from private.incident_digests
  where status = 'failed'
    and attempts < 4
    and created_at > now() - interval '24 hours'
    and (next_retry_at is null or next_retry_at <= now())
  order by created_at asc
  limit 1
  for update skip locked;

  if retry_row.id is not null then
    update private.incident_digests
      set status = 'pending', attempts = attempts + 1
      where id = retry_row.id;
    return retry_row.payload;
  end if;

  -- 2. Límite de frecuencia: máximo un resumen nuevo cada 50 minutos
  if st.last_digest_at is not null and st.last_digest_at > now() - interval '50 minutes' then
    return null;
  end if;

  -- 3. Snapshot inmutable de incidencias reales abiertas/en revisión posteriores al último corte
  select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into items
  from (
    select
      i.id,
      p.username,
      i.route,
      i.operation,
      i.code,
      i.occurrences,
      i.last_seen,
      i.kind
    from private.incidents i
    join public.profiles p on p.id = i.profile_id
    where i.kind in ('handled', 'render', 'unhandled')
      and i.status <> 'resolved'
      and i.last_seen > st.last_notified_at
    order by i.last_seen desc
    limit 100
  ) t;

  if jsonb_array_length(items) = 0 then
    return null;
  end if;

  snap := jsonb_build_object(
    'id', digest_id,
    'created_at', now(),
    'incidents', items
  );

  insert into private.incident_digests(id, payload, status, attempts)
  values (digest_id, snap, 'pending', 1);

  update private.incident_mail_state
    set last_notified_at = now(), last_digest_at = now()
    where id = 1;

  return snap;
end;
$$;

create or replace function public.incident_mail_finish(
  p_digest uuid,
  p_status text,
  p_provider_id text default null,
  p_error text default null,
  p_retryable boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cur private.incident_digests;
  next_status text;
  retry_at timestamptz := null;
begin
  select * into cur from private.incident_digests where id = p_digest for update;
  if cur.id is null then return; end if;

  if p_status = 'sent' then
    update private.incident_digests
      set status = 'sent', provider_id = left(coalesce(p_provider_id, ''), 80), last_error = null, sent_at = now(), next_retry_at = null
      where id = p_digest;
  else
    if coalesce(p_retryable, false) and cur.attempts < 4 and cur.created_at > now() - interval '24 hours' then
      next_status := 'failed';
      retry_at := now() + make_interval(mins => (15 * cur.attempts));
    else
      next_status := 'abandoned';
    end if;
    update private.incident_digests
      set status = next_status, last_error = left(coalesce(p_error, 'MAIL_FAILED'), 80), next_retry_at = retry_at
      where id = p_digest;
  end if;
end;
$$;

revoke all on function
  public.incident_mail_authorize(text),
  public.incident_mail_claim(),
  public.incident_mail_finish(uuid, text, text, text, boolean)
from public, anon, authenticated;

grant execute on function
  public.incident_mail_authorize(text),
  public.incident_mail_claim(),
  public.incident_mail_finish(uuid, text, text, text, boolean)
to service_role;

-- Programador seguro con tickets de un solo uso (solo cuando pg_cron y pg_net están instalados en Supabase hospedado)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_net') then
    execute $fn$
      create or replace function private.enqueue_incident_mail(p_url text)
      returns bigint
      language plpgsql
      security invoker
      set search_path = ''
      as $body$
      declare
        token text;
        request_id bigint;
      begin
        if p_url !~ '^https://[a-z0-9]+\.supabase\.co/functions/v1/incident-mail$' then
          raise exception 'URL de correo inválida';
        end if;
        token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
        insert into private.incident_mail_tickets(token_hash, expires_at)
        values (sha256(convert_to(token, 'UTF8')), clock_timestamp() + interval '5 minutes');
        select net.http_post(
          url := p_url,
          headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || token),
          body := '{"action":"dispatch"}'::jsonb,
          timeout_milliseconds := 30000
        ) into request_id;
        return request_id;
      end;
      $body$;
    $fn$;
    revoke all on function private.enqueue_incident_mail(text) from public, anon, authenticated, service_role;
  end if;

  if exists (select 1 from pg_extension where extname = 'pg_cron') and exists (select 1 from pg_extension where extname = 'pg_net') then
    perform cron.schedule(
      'shirogram-incident-mail',
      '17 * * * *',
      $cron$select private.enqueue_incident_mail('https://hfizymxlkyanxuhezpta.supabase.co/functions/v1/incident-mail');$cron$
    );
  end if;
end $$;
