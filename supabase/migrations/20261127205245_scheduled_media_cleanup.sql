-- Single-use cleanup authorizations. No long-lived scheduler credential.
create table private.cleanup_tickets (
 token_hash bytea primary key,
 expires_at timestamptz not null,
 consumed_at timestamptz
);
alter table private.cleanup_tickets enable row level security;
revoke all on private.cleanup_tickets from public, anon, authenticated, service_role;

create function public.media_cleanup_authorize(p_token text)
returns boolean language plpgsql security definer set search_path='' as $$
declare changed integer;
begin
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then return false; end if;
 update private.cleanup_tickets set consumed_at=clock_timestamp()
 where token_hash=sha256(convert_to(p_token,'UTF8'))
 and consumed_at is null and expires_at>clock_timestamp();
 get diagnostics changed = row_count;
 return changed=1;
end $$;
revoke all on function public.media_cleanup_authorize(text) from public, anon, authenticated;
grant execute on function public.media_cleanup_authorize(text) to service_role;

-- HOSTED SCHEDULER: pg_cron and pg_net are provided by hosted Supabase.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create function private.enqueue_media_cleanup(p_url text)
returns bigint language plpgsql security invoker set search_path='' as $$
declare token text; request_id bigint;
begin
 if p_url !~ '^https://[a-z0-9]+\.supabase\.co/functions/v1/media$' then
  raise exception 'URL de limpieza inválida';
 end if;
 delete from private.cleanup_tickets where expires_at<clock_timestamp();
 token := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');
 insert into private.cleanup_tickets(token_hash,expires_at)
 values(sha256(convert_to(token,'UTF8')),clock_timestamp()+interval '5 minutes');
 select net.http_post(
  url:=p_url,
  headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || token),
  body:='{"action":"cleanup"}'::jsonb,
  timeout_milliseconds:=60000
 ) into request_id;
 return request_id;
end $$;
revoke all on function private.enqueue_media_cleanup(text) from public, anon, authenticated, service_role;
