-- SHIROGRAM · ejecutar una vez en un proyecto Supabase nuevo.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table public.profiles (
 id uuid primary key default gen_random_uuid(), username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
 full_name text not null default '' check(length(full_name)<=60), avatar_url text, bio text not null default '' check(length(bio)<=300),
 character_age int check(character_age between 12 and 99), grade_course text not null default '' check(length(grade_course)<=60),
 club text not null default '' check(length(club)<=60), gang text check(length(gang)<=60),
 role text not null default 'student' check(role in ('student','staff','official')),
 is_verified boolean not null default false, is_featured boolean not null default false,
 accepted_ic_rules boolean not null default false, rules_version text, rules_accepted_at timestamptz,
 created_at timestamptz not null default now());
create unique index one_featured_student on public.profiles(is_featured) where is_featured;
create table private.profile_accounts(profile_id uuid primary key references public.profiles on delete cascade, user_id uuid not null unique references auth.users on delete cascade);
create function public.my_profile_id() returns uuid language sql stable security definer set search_path='' as $$ select profile_id from private.profile_accounts where user_id=auth.uid() $$;
create function public.is_staff() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.profiles where id=public.my_profile_id() and role='staff') $$;
create function public.is_ready() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.profiles where id=public.my_profile_id() and accepted_ic_rules and rules_version='2026-11-v1' and length(full_name)>0 and character_age is not null and length(grade_course)>0) $$;
create function private.new_user() returns trigger language plpgsql security definer set search_path='' as $$ declare p uuid:=gen_random_uuid(); begin
 insert into public.profiles(id,username) values(p,'u_'||substr(replace(p::text,'-',''),1,22));
 insert into private.profile_accounts values(p,new.id); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.new_user();
create function public.complete_onboarding(p_username text,p_name text,p_age int,p_course text,p_accept boolean) returns void language plpgsql security definer set search_path='' as $$ begin
 if auth.uid() is null or p_accept is not true or length(trim(p_name))=0 or length(trim(p_course))=0 or p_age is null then raise exception 'Completa el personaje y acepta las normas'; end if;
 update public.profiles set username=lower(trim(p_username)),full_name=trim(p_name),character_age=p_age,grade_course=trim(p_course),accepted_ic_rules=true,rules_version='2026-11-v1',rules_accepted_at=now() where id=public.my_profile_id(); end $$;
create table private.media (
 id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.profiles on delete cascade,
 staging_key text not null unique, final_key text unique, image_url text, size_bytes int not null check(size_bytes between 1 and 8388608), mime text not null check(mime in ('image/jpeg','image/png','image/webp')),
 status text not null default 'pending' check(status in ('pending','ready','attached','deleting')), created_at timestamptz not null default now());
create table public.posts (
 id uuid primary key default gen_random_uuid(),profile_id uuid references public.profiles on delete cascade,
 image_url text not null,caption text not null default '' check(length(caption)<=2200), location text not null default '' check(length(location)<=80),
 category text not null check(category in ('My daily life','Outfit of the day','School moments','Friendship','Anonymous thoughts','Late night','Club activities','Gang life','Official Event')),
 is_anonymous boolean not null default false, created_at timestamptz not null default now(),
 check((is_anonymous and profile_id is null) or (not is_anonymous and profile_id is not null)));
create index posts_cursor on public.posts(created_at desc,id desc);
create index posts_profile on public.posts(profile_id,created_at desc);
create index posts_category on public.posts(category,created_at desc);
create table private.post_authors(post_id uuid primary key references public.posts on delete cascade, profile_id uuid not null references public.profiles on delete cascade,media_id uuid not null unique references private.media);
create index authors_profile on private.post_authors(profile_id);
create table public.post_likes(post_id uuid references public.posts on delete cascade,profile_id uuid references public.profiles on delete cascade,created_at timestamptz not null default now(),primary key(post_id,profile_id));
create table public.post_comments(id uuid primary key default gen_random_uuid(),post_id uuid not null references public.posts on delete cascade,profile_id uuid not null references public.profiles on delete cascade,content text not null check(length(trim(content)) between 1 and 1000),created_at timestamptz not null default now());
create index comments_post on public.post_comments(post_id,created_at);
create table public.follows(follower_id uuid references public.profiles on delete cascade,following_id uuid references public.profiles on delete cascade,created_at timestamptz not null default now(),primary key(follower_id,following_id),check(follower_id<>following_id));
create index follows_target on public.follows(following_id);
create table public.reports(id uuid primary key default gen_random_uuid(),reporter_id uuid not null references public.profiles on delete cascade,post_id uuid not null references public.posts on delete cascade,reason text not null check(length(trim(reason)) between 5 and 1000),status text not null default 'pending' check(status in ('pending','resolved')),created_at timestamptz not null default now(),unique(reporter_id,post_id));
create index reports_status on public.reports(status,created_at);
create table public.moderation_log(id uuid primary key default gen_random_uuid(),staff_id uuid not null references public.profiles, action text not null,target_id uuid not null,details jsonb not null default '{}',created_at timestamptz not null default now());
create function public.create_post(p_media uuid,p_caption text,p_location text,p_category text,p_anonymous boolean) returns uuid language plpgsql security definer set search_path='' as $$ declare m private.media; pid uuid:=gen_random_uuid(); begin
 if not public.is_ready() then raise exception 'Completa el onboarding'; end if;
 select * into m from private.media where id=p_media and profile_id=public.my_profile_id() and status='ready' for update;
 if m.id is null then raise exception 'Imagen no autorizada o no verificada'; end if;
 if p_category='Official Event' and not exists(select 1 from public.profiles where id=public.my_profile_id() and role in ('staff','official')) then raise exception 'Solo cuentas institucionales'; end if;
 insert into public.posts(id,profile_id,image_url,caption,location,category,is_anonymous) values(pid,case when p_anonymous then null else public.my_profile_id() end,m.image_url,p_caption,p_location,p_category,p_anonymous);
 insert into private.post_authors values(pid,public.my_profile_id(),m.id); update private.media set status='attached' where id=m.id;return pid;end $$;
create function public.staff_author(p_post uuid) returns uuid language plpgsql stable security definer set search_path='' as $$ begin if not public.is_staff() then raise exception 'Solo staff';end if;return (select profile_id from private.post_authors where post_id=p_post);end $$;
create function public.moderate(p_action text,p_target uuid,p_value boolean default false) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.is_staff() or not public.is_ready() then raise exception 'Solo staff';end if;
 if p_action='delete_post' then
 update private.media set status='deleting' where id=(select media_id from private.post_authors where post_id=p_target);
 delete from public.posts where id=p_target;
 elsif p_action='resolve_report' then update public.reports set status='resolved' where id=p_target;
 elsif p_action='verify' then update public.profiles set is_verified=p_value where id=p_target;
 elsif p_action='feature' then
 perform pg_advisory_xact_lock(17012026);
 if p_value and not exists(select 1 from public.profiles where id=p_target and role='student') then raise exception 'Selecciona un estudiante';end if;
 if p_value then update public.profiles set is_featured=false where is_featured;end if;
 update public.profiles set is_featured=p_value where id=p_target;
 else raise exception 'Acción inválida';end if;
 insert into public.moderation_log(staff_id,action,target_id,details) values(public.my_profile_id(),p_action,p_target,jsonb_build_object('value',p_value));end $$;
-- Backend-only media operations. No access for JWTs from browsers.
create function public.media_reserve(p_profile uuid,p_size int,p_mime text) returns jsonb language plpgsql security definer set search_path='' as $$ declare m private.media;begin
 if not exists(select 1 from public.profiles where id=p_profile and accepted_ic_rules and rules_version='2026-11-v1') then raise exception 'Onboarding requerido';end if;
 perform 1 from public.profiles where id=p_profile for update;
 if (select count(*) from private.media where profile_id=p_profile and created_at>now()-interval '1 hour')>=20 then raise exception 'Límite de subidas alcanzado';end if;
 insert into private.media(profile_id,staging_key,size_bytes,mime) values(p_profile,'staging/'||gen_random_uuid()::text,p_size,p_mime) returning * into m;return to_jsonb(m);end $$;
create function public.media_get(p_id uuid,p_profile uuid) returns jsonb language sql security definer set search_path='' as $$ select to_jsonb(m) from private.media m where id=p_id and profile_id=p_profile and status in ('pending','ready') and created_at>now()-interval '15 minutes' $$;
create function public.media_ready(p_id uuid,p_profile uuid,p_key text,p_url text) returns void language sql security definer set search_path='' as $$ update private.media set final_key=p_key,image_url=p_url,status='ready' where id=p_id and profile_id=p_profile and status='pending' $$;
create function public.media_cleanup_list() returns jsonb language sql security definer set search_path='' as $$ with candidates as (select id from private.media where status='deleting' or (status in ('pending','ready') and created_at<now()-interval '24 hours') order by created_at limit 100 for update skip locked), claimed as (update private.media set status='deleting' where id in (select id from candidates) returning *) select coalesce(jsonb_agg(to_jsonb(claimed)),'[]'::jsonb) from claimed $$;
create function public.media_cleanup_done(p_id uuid) returns void language sql security definer set search_path='' as $$ delete from private.media where id=p_id and (status='deleting' or (status in ('pending','ready') and created_at<now()-interval '24 hours')) $$;
create table private.avatar_media(profile_id uuid primary key references public.profiles on delete cascade,media_id uuid not null unique references private.media);
alter table private.avatar_media enable row level security;
create function public.set_avatar(p_media uuid) returns void language plpgsql security definer set search_path='' as $$ declare m private.media; old_id uuid;begin
 if not public.is_ready() then raise exception 'Completa el onboarding';end if;
 perform 1 from public.profiles where id=public.my_profile_id() for update;
 select * into m from private.media where id=p_media and profile_id=public.my_profile_id() and status='ready' for update;
 if m.id is null then raise exception 'Imagen no autorizada';end if;
 select media_id into old_id from private.avatar_media where profile_id=public.my_profile_id();
 update private.media set status='deleting' where id=old_id;
 insert into private.avatar_media values(public.my_profile_id(),m.id) on conflict(profile_id) do update set media_id=excluded.media_id;
 update public.profiles set avatar_url=m.image_url where id=public.my_profile_id();
 update private.media set status='attached' where id=m.id;
 end $$;
-- Enable RLS on every table, including private relations.
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
alter table public.follows enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_log enable row level security;
alter table private.profile_accounts enable row level security;
alter table private.post_authors enable row level security;
alter table private.media enable row level security;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all tables in schema private from anon, authenticated;
grant select on public.profiles to authenticated;
grant update(username,full_name,bio,character_age,grade_course,club,gang) on public.profiles to authenticated;
grant select on public.posts to authenticated;
grant select,insert,delete on public.post_likes,public.follows to authenticated;
grant select,insert,delete on public.post_comments to authenticated;
grant select on public.reports,public.moderation_log to authenticated;
grant insert(reporter_id,post_id,reason) on public.reports to authenticated;
create policy profile_read on public.profiles for select to authenticated using(id=public.my_profile_id() or public.is_ready());
create policy profile_edit on public.profiles for update to authenticated using(id=public.my_profile_id()) with check(id=public.my_profile_id());
create policy post_read on public.posts for select to authenticated using(public.is_ready());
create policy likes_read on public.post_likes for select to authenticated using(public.is_ready());
create policy likes_add on public.post_likes for insert to authenticated with check(public.is_ready() and profile_id=public.my_profile_id());
create policy likes_remove on public.post_likes for delete to authenticated using(public.is_ready() and profile_id=public.my_profile_id());
create policy comments_read on public.post_comments for select to authenticated using(public.is_ready());
create policy comments_add on public.post_comments for insert to authenticated with check(public.is_ready() and profile_id=public.my_profile_id());
create policy comments_remove on public.post_comments for delete to authenticated using(public.is_ready() and (profile_id=public.my_profile_id() or public.is_staff()));
create policy follows_read on public.follows for select to authenticated using(public.is_ready());
create policy follows_add on public.follows for insert to authenticated with check(public.is_ready() and follower_id=public.my_profile_id());
create policy follows_remove on public.follows for delete to authenticated using(public.is_ready() and follower_id=public.my_profile_id());
create policy reports_add on public.reports for insert to authenticated with check(public.is_ready() and reporter_id=public.my_profile_id());
create policy reports_staff on public.reports for select to authenticated using(public.is_ready() and public.is_staff());
create policy log_staff on public.moderation_log for select to authenticated using(public.is_ready() and public.is_staff());
-- Explicit execution grants: new functions are executable by PUBLIC unless revoked.
revoke execute on all functions in schema public from public,anon,authenticated;
revoke execute on all functions in schema private from public,anon,authenticated;
grant execute on function public.my_profile_id(),public.is_staff(),public.is_ready(),public.complete_onboarding(text,text,int,text,boolean),public.create_post(uuid,text,text,text,boolean),public.staff_author(uuid),public.moderate(text,uuid,boolean),public.set_avatar(uuid) to authenticated;
grant execute on function public.media_reserve(uuid,int,text),public.media_get(uuid,uuid),public.media_ready(uuid,uuid,text,text),public.media_cleanup_list(),public.media_cleanup_done(uuid) to service_role;
commit;
-- Supabase Realtime: publish only likes (never private.post_authors).
-- Run independently if your local PostgreSQL has no supabase_realtime publication.
do $$ begin if exists(select 1 from pg_publication where pubname='supabase_realtime') then alter publication supabase_realtime add table public.post_likes;end if;end $$;

begin;
create index media_profile_created on private.media(profile_id,created_at desc);
create index moderation_staff on public.moderation_log(staff_id);
create index comments_profile on public.post_comments(profile_id);
create index likes_profile on public.post_likes(profile_id);
create index reports_post on public.reports(post_id);
commit;

-- Scheduled media cleanup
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

-- Official rules replace provisional acceptance. Existing profiles must accept v2.


create or replace function public.is_ready() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.profiles where id=public.my_profile_id() and accepted_ic_rules and rules_version='2026-11-v2' and length(full_name)>0 and character_age is not null and length(grade_course)>0) $$;

create or replace function public.media_reserve(p_profile uuid,p_size int,p_mime text) returns jsonb language plpgsql security definer set search_path='' as $$ declare m private.media;begin
 if not exists(select 1 from public.profiles where id=p_profile and accepted_ic_rules and rules_version='2026-11-v2') then raise exception 'Onboarding requerido';end if;
 perform 1 from public.profiles where id=p_profile for update;
 if (select count(*) from private.media where profile_id=p_profile and created_at>now()-interval '1 hour')>=20 then raise exception 'Límite de subidas alcanzado';end if;
 insert into private.media(profile_id,staging_key,size_bytes,mime) values(p_profile,'staging/'||gen_random_uuid()::text,p_size,p_mime) returning * into m;return to_jsonb(m);end $$;

drop function public.complete_onboarding(text,text,int,text,boolean);
create function public.complete_onboarding(p_username text,p_name text,p_age int,p_course text,p_accept boolean,p_rules_version text default null)
returns void language plpgsql security definer set search_path='' as $$ begin
 if p_rules_version is distinct from '2026-11-v2' then raise exception 'Actualiza la página y acepta la versión vigente de las normas'; end if;
 if auth.uid() is null or p_accept is not true or p_name is null or length(trim(p_name))=0 or p_course is null or length(trim(p_course))=0 or p_age is null then raise exception 'Completa el personaje y acepta las normas'; end if;
 update public.profiles set username=lower(trim(p_username)),full_name=trim(p_name),character_age=p_age,grade_course=trim(p_course),accepted_ic_rules=true,rules_version='2026-11-v2',rules_accepted_at=now() where id=public.my_profile_id();
 if not found then raise exception 'Perfil no encontrado'; end if;
end $$;
revoke all on function public.complete_onboarding(text,text,int,text,boolean,text) from public, anon;
grant execute on function public.complete_onboarding(text,text,int,text,boolean,text) to authenticated;

create table private.incidents (
 id uuid primary key default gen_random_uuid(),
 profile_id uuid not null references public.profiles on delete cascade,
 route text not null, operation text not null, code text not null, source_ref text not null default '',
 kind text not null check(kind in ('handled','render','unhandled','test')),
 status text not null default 'open' check(status in ('open','in_progress','resolved')),
 note text not null default '' check(length(note)<=1000),
 occurrences integer not null default 1,
 first_seen timestamptz not null default now(), last_seen timestamptz not null default now(),
 unique(profile_id,route,operation,code,source_ref,kind)
);
create index incidents_recent on private.incidents(last_seen desc);
create table private.incident_rate (
 profile_id uuid primary key references public.profiles on delete cascade,
 window_start timestamptz not null, attempts integer not null
);
alter table private.incidents enable row level security;
alter table private.incident_rate enable row level security;
revoke all on private.incidents,private.incident_rate from public,anon,authenticated,service_role;

create function public.report_incident(p_route text,p_operation text,p_code text,p_source text default '',p_kind text default 'handled')
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=public.my_profile_id(); count_attempts integer; incident uuid;
begin
 if actor is null then raise exception 'Inicia sesión'; end if;
 if p_route is null or p_route not in ('/','/explore','/publish','/activity','/profile','/staff','/auth','/other')
 or p_operation is null or p_operation not in ('database','image_reserve','image_upload','image_finalize','render','unhandled','qa_test')
 or p_kind is null or p_kind not in ('handled','render','unhandled','test')
 or p_code is null or p_code !~ '^(PGRST[0-9]{3}|[0-9][0-9A-Z]{4}|HTTP_[45][0-9]{2}|NETWORK_FAILURE|RENDER_ERROR|UNHANDLED_ERROR|APPLICATION_ERROR|QA_TEST)$'
 or p_source is null or (p_source<>'' and p_source !~ '^[a-zA-Z0-9_.-]{1,90}\.(js|ts|tsx|jsx):[0-9]{1,7}:[0-9]{1,7}$') then
  raise exception 'Metadatos de incidencia inválidos';
 end if;
 if (p_kind='test' or p_code='QA_TEST' or p_operation='qa_test') and not public.is_staff() then raise exception 'Solo staff'; end if;
 insert into private.incident_rate values(actor,now(),1)
 on conflict(profile_id) do update set
 attempts=case when private.incident_rate.window_start<now()-interval '1 hour' then 1 else least(private.incident_rate.attempts+1,31) end,
 window_start=case when private.incident_rate.window_start<now()-interval '1 hour' then now() else private.incident_rate.window_start end
 returning attempts into count_attempts;
 if count_attempts>30 then return null; end if;
 insert into private.incidents(profile_id,route,operation,code,source_ref,kind)
 values(actor,p_route,p_operation,p_code,p_source,p_kind)
 on conflict(profile_id,route,operation,code,source_ref,kind) do update set
 occurrences=least(private.incidents.occurrences+1,2147483647),last_seen=now(),
 status=case when private.incidents.status='resolved' then 'open' else private.incidents.status end
 returning id into incident;
 return incident;
end $$;

create function public.list_incidents(p_status text default 'open',p_search text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.is_staff() then raise exception 'Solo staff'; end if;
 if p_status is null or p_status not in ('open','in_progress','resolved','all') then raise exception 'Estado inválido'; end if;
 if p_search is null or length(p_search)>64 then raise exception 'Búsqueda inválida'; end if;
 select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) into result from (
  select i.*,p.username,p.full_name from private.incidents i join public.profiles p on p.id=i.profile_id
  where (p_status='all' or i.status=p_status)
  and (p_search='' or position(lower(p_search) in lower(p.username))>0 or left(i.id::text,length(p_search))=lower(p_search))
  order by i.last_seen desc limit 100
 ) t;
 return result;
end $$;

create function public.update_incident(p_id uuid,p_status text,p_note text default '')
returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.is_staff() then raise exception 'Solo staff'; end if;
 if p_status is null or p_status not in ('open','in_progress','resolved') or p_note is null or length(p_note)>1000 then raise exception 'Estado o nota inválidos'; end if;
 update private.incidents set status=p_status,note=trim(p_note) where id=p_id;
 if not found then raise exception 'Incidencia no encontrada'; end if;
 insert into public.moderation_log(staff_id,action,target_id,details)
 values(public.my_profile_id(),'incident_'||p_status,p_id,'{}'::jsonb);
end $$;

create function public.count_incidents() returns integer language plpgsql security definer set search_path='' as $$
declare total integer; begin
 if not public.is_staff() then raise exception 'Solo staff'; end if;
 select count(*) into total from private.incidents where status<>'resolved'; return total;
end $$;
revoke all on function public.report_incident(text,text,text,text,text),public.list_incidents(text,text),public.update_incident(uuid,text,text),public.count_incidents() from public,anon;
grant execute on function public.report_incident(text,text,text,text,text),public.list_incidents(text,text),public.update_incident(uuid,text,text),public.count_incidents() to authenticated;

-- HOSTED SCHEDULER: retention of diagnostic metadata, not social content.
select cron.schedule('shirogram-incident-retention','43 3 * * *',
 $$delete from private.incidents where last_seen<now()-interval '30 days';$$);


-- Fase 2: hashtags, publicaciones populares, menciones @usuario, Realtime en Actividad y control de sanciones.
-- Ver migración completa en supabase/migrations/20261202000100_phase2_community_sanctions.sql
begin;
alter table public.posts add column if not exists hashtags text[] not null default '{}';
create or replace function private.extract_hashtags(p_text text) returns text[] language sql immutable set search_path='' as $$
 select coalesce((select array_agg(tag order by first_pos) from (select lower(m[1]) as tag, min(ord) as first_pos from regexp_matches(coalesce(p_text,''),'#([[:alnum:]_]{1,40})','g') with ordinality as t(m,ord) group by lower(m[1]) order by min(ord) limit 20) s),'{}'::text[]);
$$;
create or replace function private.sync_post_hashtags() returns trigger language plpgsql security definer set search_path='' as $$ begin new.hashtags:=private.extract_hashtags(new.caption); return new; end $$;
drop trigger if exists trg_posts_sync_hashtags on public.posts;
create trigger trg_posts_sync_hashtags before insert or update of caption on public.posts for each row execute function private.sync_post_hashtags();
create index if not exists posts_hashtags_gin on public.posts using gin (hashtags);

create table if not exists public.mentions (
 id uuid primary key default gen_random_uuid(),
 mentioned_profile_id uuid not null references public.profiles(id) on delete cascade,
 actor_profile_id uuid references public.profiles(id) on delete cascade,
 post_id uuid not null references public.posts(id) on delete cascade,
 comment_id uuid references public.post_comments(id) on delete cascade,
 source_kind text not null check (source_kind in ('post','comment')),
 created_at timestamptz not null default now(),
 check ((source_kind='post' and comment_id is null) or (source_kind='comment' and comment_id is not null))
);
create unique index if not exists mentions_post_unique on public.mentions(post_id,mentioned_profile_id) where comment_id is null;
create unique index if not exists mentions_comment_unique on public.mentions(comment_id,mentioned_profile_id) where comment_id is not null;
create index if not exists mentions_target_created on public.mentions(mentioned_profile_id,created_at desc);
alter table public.mentions enable row level security;
revoke all on public.mentions from public,anon,authenticated;
grant select on public.mentions to authenticated;

create or replace function private.extract_mentions(p_text text) returns text[] language sql immutable set search_path='' as $$
 select coalesce((select array_agg(uname order by first_pos) from (select lower(m[1]) as uname, min(ord) as first_pos from regexp_matches(coalesce(p_text,''),'(?:^|[^[:alnum:]_])@([a-zA-Z0-9_]{3,24})','g') with ordinality as t(m,ord) group by lower(m[1]) order by min(ord) limit 15) s),'{}'::text[]);
$$;
create or replace function private.sync_post_mentions() returns trigger language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=case when new.is_anonymous then null else new.profile_id end; caller_id uuid:=public.my_profile_id();
begin
 insert into public.mentions(mentioned_profile_id,actor_profile_id,post_id,comment_id,source_kind)
 select p.id,actor_id,new.id,null,'post' from public.profiles p where p.username=any(private.extract_mentions(new.caption)) and p.id is distinct from coalesce(new.profile_id,caller_id) on conflict do nothing;
 return new;
end $$;
drop trigger if exists trg_posts_sync_mentions on public.posts;
create trigger trg_posts_sync_mentions after insert on public.posts for each row execute function private.sync_post_mentions();
create or replace function private.sync_comment_mentions() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.mentions(mentioned_profile_id,actor_profile_id,post_id,comment_id,source_kind)
 select p.id,new.profile_id,new.post_id,new.id,'comment' from public.profiles p where p.username=any(private.extract_mentions(new.content)) and p.id<>new.profile_id on conflict do nothing;
 return new;
end $$;
drop trigger if exists trg_comments_sync_mentions on public.post_comments;
create trigger trg_comments_sync_mentions after insert on public.post_comments for each row execute function private.sync_comment_mentions();

create table if not exists public.sanctions (
 id uuid primary key default gen_random_uuid(),
 profile_id uuid not null references public.profiles(id) on delete cascade,
 staff_id uuid not null references public.profiles(id),
 kind text not null check (kind in ('warning','mute','suspend')),
 reason text not null check (length(trim(reason)) between 5 and 500),
 expires_at timestamptz, revoked_at timestamptz, revoked_by uuid references public.profiles(id),
 created_at timestamptz not null default now()
);
create index if not exists sanctions_active_profile on public.sanctions(profile_id,created_at desc) where revoked_at is null;
alter table public.sanctions enable row level security;
revoke all on public.sanctions from public,anon,authenticated;
grant select on public.sanctions to authenticated;

create or replace function public.is_suspended(p_profile uuid default public.my_profile_id()) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.sanctions s where s.profile_id=p_profile and s.kind='suspend' and s.revoked_at is null and (s.expires_at is null or s.expires_at>now()));
$$;
create or replace function public.is_muted(p_profile uuid default public.my_profile_id()) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.sanctions s where s.profile_id=p_profile and s.kind in ('mute','suspend') and s.revoked_at is null and (s.expires_at is null or s.expires_at>now()));
$$;

drop policy if exists mentions_read on public.mentions;
create policy mentions_read on public.mentions for select to authenticated using (public.is_ready() and not public.is_suspended() and mentioned_profile_id=public.my_profile_id());
drop policy if exists sanctions_read on public.sanctions;
create policy sanctions_read on public.sanctions for select to authenticated using (profile_id=public.my_profile_id() or public.is_staff());
drop policy if exists profile_edit on public.profiles;
create policy profile_edit on public.profiles for update to authenticated using (id=public.my_profile_id() and not public.is_suspended()) with check (id=public.my_profile_id() and not public.is_suspended());
drop policy if exists post_read on public.posts;
create policy post_read on public.posts for select to authenticated using (public.is_ready() and not public.is_suspended());
drop policy if exists likes_read on public.post_likes;
create policy likes_read on public.post_likes for select to authenticated using (public.is_ready() and not public.is_suspended());
drop policy if exists likes_add on public.post_likes;
create policy likes_add on public.post_likes for insert to authenticated with check (public.is_ready() and not public.is_muted() and profile_id=public.my_profile_id());
drop policy if exists likes_remove on public.post_likes;
create policy likes_remove on public.post_likes for delete to authenticated using (public.is_ready() and not public.is_suspended() and profile_id=public.my_profile_id());
drop policy if exists comments_read on public.post_comments;
create policy comments_read on public.post_comments for select to authenticated using (public.is_ready() and not public.is_suspended());
drop policy if exists comments_add on public.post_comments;
create policy comments_add on public.post_comments for insert to authenticated with check (public.is_ready() and not public.is_muted() and profile_id=public.my_profile_id());
drop policy if exists follows_read on public.follows;
create policy follows_read on public.follows for select to authenticated using (public.is_ready() and not public.is_suspended());
drop policy if exists follows_add on public.follows;
create policy follows_add on public.follows for insert to authenticated with check (public.is_ready() and not public.is_muted() and follower_id=public.my_profile_id());
drop policy if exists follows_remove on public.follows;
create policy follows_remove on public.follows for delete to authenticated using (public.is_ready() and not public.is_suspended() and follower_id=public.my_profile_id());
drop policy if exists reports_add on public.reports;
create policy reports_add on public.reports for insert to authenticated with check (public.is_ready() and not public.is_suspended() and reporter_id=public.my_profile_id());

create or replace function public.create_post(p_media uuid,p_caption text,p_location text,p_category text,p_anonymous boolean) returns uuid language plpgsql security definer set search_path='' as $$ declare m private.media; pid uuid:=gen_random_uuid(); begin
 if not public.is_ready() then raise exception 'Completa el onboarding'; end if;
 if public.is_muted() then raise exception 'Tu cuenta tiene una sanción activa que impide publicar'; end if;
 select * into m from private.media where id=p_media and profile_id=public.my_profile_id() and status='ready' for update;
 if m.id is null then raise exception 'Imagen no autorizada o no verificada'; end if;
 if p_category='Official Event' and not exists(select 1 from public.profiles where id=public.my_profile_id() and role in ('staff','official')) then raise exception 'Solo cuentas institucionales'; end if;
 insert into public.posts(id,profile_id,image_url,caption,location,category,is_anonymous) values(pid,case when p_anonymous then null else public.my_profile_id() end,m.image_url,p_caption,p_location,p_category,p_anonymous);
 insert into private.post_authors values(pid,public.my_profile_id(),m.id); update private.media set status='attached' where id=m.id; return pid;
end $$;
create or replace function public.set_avatar(p_media uuid) returns void language plpgsql security definer set search_path='' as $$ declare m private.media; old_id uuid; begin
 if not public.is_ready() then raise exception 'Completa el onboarding'; end if;
 if public.is_suspended() then raise exception 'Tu cuenta está suspendida'; end if;
 perform 1 from public.profiles where id=public.my_profile_id() for update;
 select * into m from private.media where id=p_media and profile_id=public.my_profile_id() and status='ready' for update;
 if m.id is null then raise exception 'Imagen no autorizada'; end if;
 select media_id into old_id from private.avatar_media where profile_id=public.my_profile_id();
 update private.media set status='deleting' where id=old_id;
 insert into private.avatar_media values(public.my_profile_id(),m.id) on conflict(profile_id) do update set media_id=excluded.media_id;
 update public.profiles set avatar_url=m.image_url where id=public.my_profile_id();
 update private.media set status='attached' where id=m.id;
end $$;
create or replace function public.media_reserve(p_profile uuid,p_size int,p_mime text) returns jsonb language plpgsql security definer set search_path='' as $$ declare m private.media; begin
 if not exists(select 1 from public.profiles where id=p_profile and accepted_ic_rules and rules_version='2026-11-v2') then raise exception 'Onboarding requerido'; end if;
 if public.is_muted(p_profile) then raise exception 'Tu cuenta tiene una sanción activa que impide subir imágenes'; end if;
 perform 1 from public.profiles where id=p_profile for update;
 if (select count(*) from private.media where profile_id=p_profile and created_at>now()-interval '1 hour')>=20 then raise exception 'Límite de subidas alcanzado'; end if;
 insert into private.media(profile_id,staging_key,size_bytes,mime) values(p_profile,'staging/'||gen_random_uuid()::text,p_size,p_mime) returning * into m; return to_jsonb(m);
end $$;

create or replace function public.apply_sanction(p_profile uuid,p_kind text,p_reason text,p_hours int default null) returns uuid language plpgsql security definer set search_path='' as $$
declare target_role text; sid uuid:=gen_random_uuid(); exp timestamptz:=null;
begin
 if not public.is_staff() or not public.is_ready() then raise exception 'Solo staff'; end if;
 if p_profile=public.my_profile_id() then raise exception 'No puedes sancionarte a ti mismo'; end if;
 select role into target_role from public.profiles where id=p_profile;
 if target_role is null then raise exception 'Personaje no encontrado'; end if;
 if target_role='staff' then raise exception 'No se puede sancionar a otra cuenta staff desde el panel'; end if;
 if p_kind not in ('warning','mute','suspend') then raise exception 'Tipo de sanción inválido'; end if;
 if p_reason is null or length(trim(p_reason))<5 or length(trim(p_reason))>500 then raise exception 'Indica un motivo de entre 5 y 500 caracteres'; end if;
 if p_hours is not null then if p_hours<1 or p_hours>8760 then raise exception 'La duración debe estar entre 1 y 8760 horas'; end if; exp:=now()+make_interval(hours=>p_hours); end if;
 insert into public.sanctions(id,profile_id,staff_id,kind,reason,expires_at) values(sid,p_profile,public.my_profile_id(),p_kind,trim(p_reason),exp);
 insert into public.moderation_log(staff_id,action,target_id,details) values(public.my_profile_id(),'sanction_'||p_kind,p_profile,jsonb_build_object('sanction_id',sid,'hours',p_hours,'reason',left(trim(p_reason),120)));
 return sid;
end $$;
create or replace function public.revoke_sanction(p_sanction uuid) returns void language plpgsql security definer set search_path='' as $$
declare target_profile uuid;
begin
 if not public.is_staff() or not public.is_ready() then raise exception 'Solo staff'; end if;
 update public.sanctions set revoked_at=now(),revoked_by=public.my_profile_id() where id=p_sanction and revoked_at is null returning profile_id into target_profile;
 if target_profile is null then raise exception 'Sanción no encontrada o ya revocada'; end if;
 insert into public.moderation_log(staff_id,action,target_id,details) values(public.my_profile_id(),'revoke_sanction',target_profile,jsonb_build_object('sanction_id',p_sanction));
end $$;
create or replace function public.get_popular_post_ids(p_category text default null,p_hashtag text default null,p_limit int default 12,p_offset int default 0)
returns table(post_id uuid,likes_count bigint,comments_count bigint,score bigint) language sql stable security definer set search_path='' as $$
 select p.id,coalesce(l.cnt,0)::bigint,coalesce(c.cnt,0)::bigint,(coalesce(l.cnt,0)*2+coalesce(c.cnt,0))::bigint
 from public.posts p
 left join (select post_id,count(*)::bigint as cnt from public.post_likes group by post_id) l on l.post_id=p.id
 left join (select post_id,count(*)::bigint as cnt from public.post_comments group by post_id) c on c.post_id=p.id
 where public.is_ready() and not public.is_suspended()
  and (p_category is null or p_category='' or p.category=p_category)
  and (p_hashtag is null or p_hashtag='' or p.hashtags @> array[lower(regexp_replace(p_hashtag,'^#',''))])
 order by (coalesce(l.cnt,0)*2+coalesce(c.cnt,0)) desc,p.created_at desc,p.id desc
 limit greatest(1,least(coalesce(p_limit,12),50)) offset greatest(0,coalesce(p_offset,0));
$$;
revoke all on function private.extract_hashtags(text),private.extract_mentions(text),private.sync_post_hashtags(),private.sync_post_mentions(),private.sync_comment_mentions() from public,anon,authenticated;
revoke all on function public.is_suspended(uuid),public.is_muted(uuid),public.apply_sanction(uuid,text,text,int),public.revoke_sanction(uuid),public.get_popular_post_ids(text,text,int,int) from public,anon;
grant execute on function public.is_suspended(uuid),public.is_muted(uuid),public.apply_sanction(uuid,text,text,int),public.revoke_sanction(uuid),public.get_popular_post_ids(text,text,int,int) to authenticated;
commit;
do $$ begin
 if exists (select 1 from pg_publication where pubname='supabase_realtime') then
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='post_comments') then alter publication supabase_realtime add table public.post_comments; end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='follows') then alter publication supabase_realtime add table public.follows; end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='mentions') then alter publication supabase_realtime add table public.mentions; end if;
 end if;
end $$;


-- Fase 3: Shirogram Stories (24h) y Shirogram Direct (mensajería privada IC).
-- Ver migración completa en supabase/migrations/20261202000200_phase3_stories_direct.sql
create table if not exists public.stories (
 id uuid primary key default gen_random_uuid(),
 profile_id uuid not null references public.profiles(id) on delete cascade,
 kind text not null check (kind in ('photo','text','poll')),
 image_url text, caption text not null default '' check (length(caption)<=300),
 bg_style text not null default 'sky' check (bg_style in ('sky','lavender','academy','midnight')),
 poll_question text check (poll_question is null or length(trim(poll_question)) between 3 and 140),
 poll_options text[] check (poll_options is null or (cardinality(poll_options) between 2 and 4)),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '24 hours'),
 check ((kind='photo' and image_url is not null) or (kind='text' and length(trim(caption))>=1) or (kind='poll' and poll_question is not null and poll_options is not null))
);
create index if not exists stories_active_idx on public.stories(expires_at desc,created_at desc);
create index if not exists stories_profile_idx on public.stories(profile_id,expires_at desc);
create table if not exists private.story_media(story_id uuid primary key references public.stories(id) on delete cascade,media_id uuid not null unique references private.media(id));
create table if not exists public.story_poll_votes(story_id uuid not null references public.stories(id) on delete cascade,profile_id uuid not null references public.profiles(id) on delete cascade,option_index smallint not null check (option_index between 0 and 3),created_at timestamptz not null default now(),primary key(story_id,profile_id));
create index if not exists story_poll_votes_story_idx on public.story_poll_votes(story_id);
create table if not exists public.story_views(story_id uuid not null references public.stories(id) on delete cascade,profile_id uuid not null references public.profiles(id) on delete cascade,viewed_at timestamptz not null default now(),primary key(story_id,profile_id));
create index if not exists story_views_story_idx on public.story_views(story_id);
alter table public.stories enable row level security;
alter table private.story_media enable row level security;
alter table public.story_poll_votes enable row level security;
alter table public.story_views enable row level security;
revoke all on public.stories,public.story_poll_votes,public.story_views from public,anon,authenticated;
revoke all on private.story_media from public,anon,authenticated;
grant select on public.stories,public.story_poll_votes to authenticated;
grant select,insert on public.story_views to authenticated;
create policy stories_read on public.stories for select to authenticated using (public.is_ready() and not public.is_suspended() and expires_at>now());
create policy story_votes_read on public.story_poll_votes for select to authenticated using (public.is_ready() and not public.is_suspended() and exists(select 1 from public.stories s where s.id=story_id and s.expires_at>now()));
create policy story_views_read on public.story_views for select to authenticated using (public.is_ready() and not public.is_suspended() and (profile_id=public.my_profile_id() or exists(select 1 from public.stories s where s.id=story_id and s.profile_id=public.my_profile_id())));
create policy story_views_add on public.story_views for insert to authenticated with check (public.is_ready() and not public.is_suspended() and profile_id=public.my_profile_id() and exists(select 1 from public.stories s where s.id=story_id and s.expires_at>now()));

create table if not exists public.conversations(
 id uuid primary key default gen_random_uuid(),
 participant_a uuid not null references public.profiles(id) on delete cascade,
 participant_b uuid not null references public.profiles(id) on delete cascade,
 last_message_at timestamptz not null default now(),
 created_at timestamptz not null default now(),
 check (participant_a<participant_b), unique(participant_a,participant_b)
);
create index if not exists conversations_a_idx on public.conversations(participant_a,last_message_at desc);
create index if not exists conversations_b_idx on public.conversations(participant_b,last_message_at desc);
create table if not exists public.direct_messages(
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null references public.conversations(id) on delete cascade,
 sender_id uuid not null references public.profiles(id) on delete cascade,
 content text not null check (length(trim(content)) between 1 and 1000),
 created_at timestamptz not null default now()
);
create index if not exists direct_messages_conv_created on public.direct_messages(conversation_id,created_at desc);
alter table public.conversations enable row level security;
alter table public.direct_messages enable row level security;
revoke all on public.conversations,public.direct_messages from public,anon,authenticated;
grant select on public.conversations to authenticated;
grant select,insert on public.direct_messages to authenticated;
create policy conversations_read on public.conversations for select to authenticated using (public.is_ready() and not public.is_suspended() and (participant_a=public.my_profile_id() or participant_b=public.my_profile_id()));
create policy direct_messages_read on public.direct_messages for select to authenticated using (public.is_ready() and not public.is_suspended() and exists(select 1 from public.conversations c where c.id=conversation_id and (c.participant_a=public.my_profile_id() or c.participant_b=public.my_profile_id())));
create policy direct_messages_add on public.direct_messages for insert to authenticated with check (public.is_ready() and not public.is_muted() and sender_id=public.my_profile_id() and exists(select 1 from public.conversations c where c.id=conversation_id and (c.participant_a=public.my_profile_id() or c.participant_b=public.my_profile_id())));


-- Fase 4: Shirogane News, Anuario Digital, Concursos Fotográficos e Insignias IC.
-- Ver migración completa en supabase/migrations/20261202000300_phase4_news_yearbook_reputation.sql
alter table public.profiles add column if not exists is_news_editor boolean not null default false;
create table if not exists public.news_articles(
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null references public.profiles(id) on delete cascade,
 title text not null check (length(trim(title)) between 4 and 120),
 summary text not null default '' check (length(summary)<=280),
 body text not null check (length(trim(body)) between 20 and 8000),
 section text not null check (section in ('portada','academia','rumores','clubes','cultura')),
 cover_image_url text, is_featured boolean not null default false, is_archived boolean not null default false,
 created_at timestamptz not null default now()
);
create table if not exists private.news_media(article_id uuid primary key references public.news_articles(id) on delete cascade,media_id uuid not null unique references private.media(id));
create table if not exists public.yearbook_entries(
 id uuid primary key default gen_random_uuid(),
 cycle text not null check (length(trim(cycle)) between 4 and 40),
 profile_id uuid not null references public.profiles(id) on delete cascade,
 image_url text not null, title text not null check (length(trim(title)) between 2 and 80),
 quote text not null default '' check (length(quote)<=220), is_archived boolean not null default false,
 created_at timestamptz not null default now()
);
create table if not exists private.yearbook_media(entry_id uuid primary key references public.yearbook_entries(id) on delete cascade,media_id uuid not null unique references private.media(id));
create table if not exists public.photo_contests(
 id uuid primary key default gen_random_uuid(),
 title text not null check (length(trim(title)) between 4 and 100),
 theme text not null check (length(trim(theme)) between 4 and 240),
 cycle text not null check (length(trim(cycle)) between 4 and 40),
 status text not null default 'open' check (status in ('open','closed')),
 winner_entry_id uuid, created_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now()
);
create table if not exists public.contest_entries(
 id uuid primary key default gen_random_uuid(),
 contest_id uuid not null references public.photo_contests(id) on delete cascade,
 profile_id uuid not null references public.profiles(id) on delete cascade,
 image_url text not null, caption text not null default '' check (length(caption)<=200),
 created_at timestamptz not null default now(), unique(contest_id,profile_id)
);
create table if not exists private.contest_media(entry_id uuid primary key references public.contest_entries(id) on delete cascade,media_id uuid not null unique references private.media(id));
create table if not exists public.contest_votes(
 contest_id uuid not null references public.photo_contests(id) on delete cascade,
 entry_id uuid not null references public.contest_entries(id) on delete cascade,
 profile_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(), primary key(contest_id,profile_id)
);
create table if not exists public.profile_badges(
 id uuid primary key default gen_random_uuid(),
 profile_id uuid not null references public.profiles(id) on delete cascade,
 code text not null check (code ~ '^[a-z0-9_]{2,32}$'),
 label text not null check (length(trim(label)) between 2 and 48),
 icon text not null default 'award' check (icon in ('award','camera','newspaper','sparkles','heart','crown')),
 awarded_by uuid references public.profiles(id),
 note text not null default '' check (length(note)<=160),
 revoked_at timestamptz, created_at timestamptz not null default now()
);
alter table public.news_articles enable row level security;
alter table private.news_media enable row level security;
alter table public.yearbook_entries enable row level security;
alter table private.yearbook_media enable row level security;
alter table public.photo_contests enable row level security;
alter table public.contest_entries enable row level security;
alter table private.contest_media enable row level security;
alter table public.contest_votes enable row level security;
alter table public.profile_badges enable row level security;


-- Bloque 2.5.b: cola privada y tickets de un solo uso para correo de incidencias (Resend).
-- Ver migración completa en supabase/migrations/20261202000400_incident_email_queue.sql
create table if not exists private.incident_mail_tickets(token_hash bytea primary key,expires_at timestamptz not null,consumed_at timestamptz);
create table if not exists private.incident_digests(id uuid primary key default gen_random_uuid(),payload jsonb not null,status text not null default 'pending' check (status in ('pending','sent','failed','abandoned')),attempts int not null default 0,provider_id text,last_error text,created_at timestamptz not null default now(),sent_at timestamptz,next_retry_at timestamptz);
create table if not exists private.incident_mail_state(id smallint primary key check (id=1),last_notified_at timestamptz not null default '1970-01-01T00:00:00Z'::timestamptz,last_digest_at timestamptz);
insert into private.incident_mail_state(id) values(1) on conflict(id) do nothing;
alter table private.incident_mail_tickets enable row level security;
alter table private.incident_digests enable row level security;
alter table private.incident_mail_state enable row level security;
revoke all on private.incident_mail_tickets,private.incident_digests,private.incident_mail_state from public,anon,authenticated,service_role;


-- Fase 5: Pulido UX/UI de la experiencia social base (bookmarks privados, Siguiendo, edición/eliminación propia).
-- Ver migración completa en supabase/migrations/20261217000100_phase5_social_ux.sql
alter table public.posts add column if not exists updated_at timestamptz;
create table if not exists public.post_bookmarks(
 profile_id uuid not null references public.profiles(id) on delete cascade,
 post_id uuid not null references public.posts(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(profile_id,post_id)
);
create index if not exists post_bookmarks_profile_created on public.post_bookmarks(profile_id,created_at desc);
alter table public.post_bookmarks enable row level security;
revoke all on public.post_bookmarks from public,anon,authenticated;
grant select,insert,delete on public.post_bookmarks to authenticated;
create policy bookmarks_read on public.post_bookmarks for select to authenticated using (public.is_ready() and not public.is_suspended() and profile_id=public.my_profile_id());
create policy bookmarks_add on public.post_bookmarks for insert to authenticated with check (public.is_ready() and not public.is_suspended() and profile_id=public.my_profile_id());
create policy bookmarks_remove on public.post_bookmarks for delete to authenticated using (public.is_ready() and not public.is_suspended() and profile_id=public.my_profile_id());


-- Fase 6: Tiempo Real (Direct enriquecido con fotos R2, borrado propio, vistas previas y badges de no leídos).
-- Ver migración completa en supabase/migrations/20261217000200_phase6_realtime_direct_stories.sql
alter table public.conversations
 add column if not exists last_message_preview text not null default '',
 add column if not exists last_sender_id uuid references public.profiles(id) on delete set null,
 add column if not exists a_last_read_at timestamptz not null default now(),
 add column if not exists b_last_read_at timestamptz not null default now();
alter table public.direct_messages add column if not exists image_url text;
create table if not exists private.direct_media(message_id uuid primary key references public.direct_messages(id) on delete cascade,media_id uuid not null unique references private.media(id));
alter table private.direct_media enable row level security;
revoke all on private.direct_media from public,anon,authenticated;
create table if not exists public.activity_reads(profile_id uuid primary key references public.profiles(id) on delete cascade,last_read_at timestamptz not null default now());
alter table public.activity_reads enable row level security;
revoke all on public.activity_reads from public,anon,authenticated;
grant select on public.activity_reads to authenticated;
create policy activity_reads_own on public.activity_reads for select to authenticated using (public.is_ready() and not public.is_suspended() and profile_id=public.my_profile_id());


-- Fase 7: Vida Escolar Interactiva (Directorio de Clubes/Pandillas, Eventos IC + RSVP, News 2.0 comentarios y reacciones).
-- Ver migración completa en supabase/migrations/20261217000300_phase7_clubs_events_news2.sql
create table if not exists public.academy_groups(
 id uuid primary key default gen_random_uuid(),
 slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
 name text not null check (length(trim(name)) between 2 and 60),
 kind text not null check (kind in ('club','gang')),
 description text not null default '' check (length(description)<=500),
 hashtag text not null default '' check (hashtag='' or hashtag ~ '^[a-z0-9_]{1,40}$'),
 meeting_info text not null default '' check (length(meeting_info)<=120),
 leader_profile_id uuid references public.profiles(id) on delete set null,
 created_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now()
);
create table if not exists public.academy_events(
 id uuid primary key default gen_random_uuid(),
 title text not null check (length(trim(title)) between 3 and 100),
 description text not null default '' check (length(description)<=1000),
 location text not null default '' check (length(location)<=100),
 starts_at timestamptz not null,
 category text not null default 'academia' check (category in ('festival','torneo','club','academia','especial')),
 group_id uuid references public.academy_groups(id) on delete set null,
 created_by uuid not null references public.profiles(id),
 is_cancelled boolean not null default false,
 created_at timestamptz not null default now()
);
create table if not exists public.event_rsvps(
 event_id uuid not null references public.academy_events(id) on delete cascade,
 profile_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(event_id,profile_id)
);
create table if not exists public.news_comments(
 id uuid primary key default gen_random_uuid(),
 article_id uuid not null references public.news_articles(id) on delete cascade,
 profile_id uuid not null references public.profiles(id) on delete cascade,
 content text not null check (length(trim(content)) between 1 and 800),
 created_at timestamptz not null default now()
);
create table if not exists public.news_reactions(
 article_id uuid not null references public.news_articles(id) on delete cascade,
 profile_id uuid not null references public.profiles(id) on delete cascade,
 kind text not null check (kind in ('heart','sparkles','flame')),
 created_at timestamptz not null default now(),
 primary key(article_id,profile_id)
);
alter table public.academy_groups enable row level security;
alter table public.academy_events enable row level security;
alter table public.event_rsvps enable row level security;
alter table public.news_comments enable row level security;
alter table public.news_reactions enable row level security;


-- Fase 9: Instagram Core (carruseles multi-foto, comentarios en hilo + likes, pines en perfil y Etiquetados).
-- Ver migración completa en supabase/migrations/20261217000400_phase9_instagram_core.sql
alter table public.posts add column if not exists pinned_at timestamptz;
create table if not exists public.post_media(
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.posts(id) on delete cascade,
 image_url text not null,
 position smallint not null check (position between 0 and 5),
 created_at timestamptz not null default now(),
 unique(post_id,position)
);
create table if not exists private.post_extra_media(
 post_media_id uuid primary key references public.post_media(id) on delete cascade,
 post_id uuid not null references public.posts(id) on delete cascade,
 media_id uuid not null unique references private.media(id)
);
alter table public.post_comments add column if not exists parent_id uuid references public.post_comments(id) on delete cascade;
create table if not exists public.comment_likes(
 comment_id uuid not null references public.post_comments(id) on delete cascade,
 profile_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(comment_id,profile_id)
);
alter table public.post_media enable row level security;
alter table private.post_extra_media enable row level security;
alter table public.comment_likes enable row level security;


-- Fase 10: Experiencia Roleplay Avanzada (ShiroNotes 24h, Estado en el campus, Banner, Amigos Cercanos, Highlights, Vínculos IC e Insights).
-- Ver migración completa en supabase/migrations/20261217000500_phase10_roleplay_advanced.sql
alter table public.profiles add column if not exists banner_url text, add column if not exists campus_status text not null default '' check (length(campus_status)<=60);
grant update(campus_status) on public.profiles to authenticated;
create table if not exists private.banner_media(profile_id uuid primary key references public.profiles(id) on delete cascade,media_id uuid not null unique references private.media(id));
create table if not exists public.shiro_notes(profile_id uuid primary key references public.profiles(id) on delete cascade,content text not null check (length(trim(content)) between 1 and 60),mood text not null default 'campus' check (mood in ('campus','music','study','club','night')),created_at timestamptz not null default now(),expires_at timestamptz not null default (now()+interval '24 hours'));
create table if not exists public.close_friends(owner_id uuid not null references public.profiles(id) on delete cascade,friend_id uuid not null references public.profiles(id) on delete cascade,created_at timestamptz not null default now(),primary key(owner_id,friend_id),check (owner_id<>friend_id));
alter table public.stories add column if not exists audience text not null default 'all' check (audience in ('all','close_friends'));
create table if not exists public.story_highlights(id uuid primary key default gen_random_uuid(),profile_id uuid not null references public.profiles(id) on delete cascade,title text not null check (length(trim(title)) between 1 and 24),icon text not null default 'sparkles' check (icon in ('sparkles','camera','heart','music','crown','flame')),created_at timestamptz not null default now());
create table if not exists public.highlight_items(id uuid primary key default gen_random_uuid(),highlight_id uuid not null references public.story_highlights(id) on delete cascade,profile_id uuid not null references public.profiles(id) on delete cascade,kind text not null check (kind in ('photo','text')),image_url text,caption text not null default '' check (length(caption)<=300),bg_style text not null default 'sky' check (bg_style in ('sky','lavender','academy','midnight')),created_at timestamptz not null default now());
create table if not exists private.highlight_media(item_id uuid primary key references public.highlight_items(id) on delete cascade,media_id uuid not null unique references private.media(id));
create table if not exists public.character_links(id uuid primary key default gen_random_uuid(),requester_id uuid not null references public.profiles(id) on delete cascade,addressee_id uuid not null references public.profiles(id) on delete cascade,relation_type text not null check (relation_type in ('best_friend','rival','partner','clubmate','sibling')),status text not null default 'pending' check (status in ('pending','accepted')),created_at timestamptz not null default now(),check (requester_id<>addressee_id));
alter table private.banner_media enable row level security;
alter table public.shiro_notes enable row level security;
alter table public.close_friends enable row level security;
alter table public.story_highlights enable row level security;
alter table public.highlight_items enable row level security;
alter table private.highlight_media enable row level security;
alter table public.character_links enable row level security;
