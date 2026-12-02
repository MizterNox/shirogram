-- SHIROGRAM · Fase 2: hashtags, publicaciones populares, menciones @usuario, Realtime en Actividad y control de sanciones.
begin;

-- 1. Hashtags normalizados en posts + índice GIN para búsqueda rápida en Explorar.
alter table public.posts
  add column if not exists hashtags text[] not null default '{}';

create or replace function private.extract_hashtags(p_text text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    (
      select array_agg(tag order by first_pos)
      from (
        select lower(m[1]) as tag, min(ord) as first_pos
        from regexp_matches(coalesce(p_text, ''), '#([[:alnum:]_]{1,40})', 'g') with ordinality as t(m, ord)
        group by lower(m[1])
        order by min(ord)
        limit 20
      ) s
    ),
    '{}'::text[]
  );
$$;

create or replace function private.sync_post_hashtags()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.hashtags := private.extract_hashtags(new.caption);
  return new;
end;
$$;

drop trigger if exists trg_posts_sync_hashtags on public.posts;
create trigger trg_posts_sync_hashtags
  before insert or update of caption on public.posts
  for each row execute function private.sync_post_hashtags();

update public.posts
  set hashtags = private.extract_hashtags(caption)
  where cardinality(hashtags) = 0 and position('#' in caption) > 0;

create index if not exists posts_hashtags_gin on public.posts using gin (hashtags);

-- 2. Menciones @usuario (sin exponer autoría cuando provienen de una confesión anónima).
create table if not exists public.mentions (
  id uuid primary key default gen_random_uuid(),
  mentioned_profile_id uuid not null references public.profiles(id) on delete cascade,
  actor_profile_id uuid references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  comment_id uuid references public.post_comments(id) on delete cascade,
  source_kind text not null check (source_kind in ('post', 'comment')),
  created_at timestamptz not null default now(),
  check ((source_kind = 'post' and comment_id is null) or (source_kind = 'comment' and comment_id is not null))
);

create unique index if not exists mentions_post_unique
  on public.mentions(post_id, mentioned_profile_id)
  where comment_id is null;

create unique index if not exists mentions_comment_unique
  on public.mentions(comment_id, mentioned_profile_id)
  where comment_id is not null;

create index if not exists mentions_target_created
  on public.mentions(mentioned_profile_id, created_at desc);

alter table public.mentions enable row level security;
revoke all on public.mentions from public, anon, authenticated;
grant select on public.mentions to authenticated;

create or replace function private.extract_mentions(p_text text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    (
      select array_agg(uname order by first_pos)
      from (
        select lower(m[1]) as uname, min(ord) as first_pos
        from regexp_matches(coalesce(p_text, ''), '(?:^|[^[:alnum:]_])@([a-zA-Z0-9_]{3,24})', 'g') with ordinality as t(m, ord)
        group by lower(m[1])
        order by min(ord)
        limit 15
      ) s
    ),
    '{}'::text[]
  );
$$;

create or replace function private.sync_post_mentions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := case when new.is_anonymous then null else new.profile_id end;
  caller_id uuid := public.my_profile_id();
begin
  insert into public.mentions(mentioned_profile_id, actor_profile_id, post_id, comment_id, source_kind)
  select p.id, actor_id, new.id, null, 'post'
  from public.profiles p
  where p.username = any(private.extract_mentions(new.caption))
    and p.id is distinct from coalesce(new.profile_id, caller_id)
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists trg_posts_sync_mentions on public.posts;
create trigger trg_posts_sync_mentions
  after insert on public.posts
  for each row execute function private.sync_post_mentions();

create or replace function private.sync_comment_mentions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.mentions(mentioned_profile_id, actor_profile_id, post_id, comment_id, source_kind)
  select p.id, new.profile_id, new.post_id, new.id, 'comment'
  from public.profiles p
  where p.username = any(private.extract_mentions(new.content))
    and p.id <> new.profile_id
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists trg_comments_sync_mentions on public.post_comments;
create trigger trg_comments_sync_mentions
  after insert on public.post_comments
  for each row execute function private.sync_comment_mentions();

-- 3. Control de sanciones (warning, mute, suspend) con enforcement en backend/RLS.
create table if not exists public.sanctions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  staff_id uuid not null references public.profiles(id),
  kind text not null check (kind in ('warning', 'mute', 'suspend')),
  reason text not null check (length(trim(reason)) between 5 and 500),
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists sanctions_active_profile
  on public.sanctions(profile_id, created_at desc)
  where revoked_at is null;

alter table public.sanctions enable row level security;
revoke all on public.sanctions from public, anon, authenticated;
grant select on public.sanctions to authenticated;

create or replace function public.is_suspended(p_profile uuid default public.my_profile_id())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists(
    select 1
    from public.sanctions s
    where s.profile_id = p_profile
      and s.kind = 'suspend'
      and s.revoked_at is null
      and (s.expires_at is null or s.expires_at > now())
  );
$$;

create or replace function public.is_muted(p_profile uuid default public.my_profile_id())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists(
    select 1
    from public.sanctions s
    where s.profile_id = p_profile
      and s.kind in ('mute', 'suspend')
      and s.revoked_at is null
      and (s.expires_at is null or s.expires_at > now())
  );
$$;

-- Políticas RLS de menciones y sanciones
drop policy if exists mentions_read on public.mentions;
create policy mentions_read on public.mentions
  for select to authenticated
  using (public.is_ready() and not public.is_suspended() and mentioned_profile_id = public.my_profile_id());

drop policy if exists sanctions_read on public.sanctions;
create policy sanctions_read on public.sanctions
  for select to authenticated
  using (profile_id = public.my_profile_id() or public.is_staff());

-- Actualizar políticas existentes para hacer cumplir mute y suspend en servidor
drop policy if exists profile_edit on public.profiles;
create policy profile_edit on public.profiles
  for update to authenticated
  using (id = public.my_profile_id() and not public.is_suspended())
  with check (id = public.my_profile_id() and not public.is_suspended());

drop policy if exists post_read on public.posts;
create policy post_read on public.posts
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

drop policy if exists likes_read on public.post_likes;
create policy likes_read on public.post_likes
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

drop policy if exists likes_add on public.post_likes;
create policy likes_add on public.post_likes
  for insert to authenticated
  with check (public.is_ready() and not public.is_muted() and profile_id = public.my_profile_id());

drop policy if exists likes_remove on public.post_likes;
create policy likes_remove on public.post_likes
  for delete to authenticated
  using (public.is_ready() and not public.is_suspended() and profile_id = public.my_profile_id());

drop policy if exists comments_read on public.post_comments;
create policy comments_read on public.post_comments
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

drop policy if exists comments_add on public.post_comments;
create policy comments_add on public.post_comments
  for insert to authenticated
  with check (public.is_ready() and not public.is_muted() and profile_id = public.my_profile_id());

drop policy if exists follows_read on public.follows;
create policy follows_read on public.follows
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

drop policy if exists follows_add on public.follows;
create policy follows_add on public.follows
  for insert to authenticated
  with check (public.is_ready() and not public.is_muted() and follower_id = public.my_profile_id());

drop policy if exists follows_remove on public.follows;
create policy follows_remove on public.follows
  for delete to authenticated
  using (public.is_ready() and not public.is_suspended() and follower_id = public.my_profile_id());

drop policy if exists reports_add on public.reports;
create policy reports_add on public.reports
  for insert to authenticated
  with check (public.is_ready() and not public.is_suspended() and reporter_id = public.my_profile_id());

-- Reforzar RPCs de creación de post, avatar y reserva de media contra cuentas sancionadas
create or replace function public.create_post(p_media uuid, p_caption text, p_location text, p_category text, p_anonymous boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare m private.media; pid uuid := gen_random_uuid();
begin
  if not public.is_ready() then raise exception 'Completa el onboarding'; end if;
  if public.is_muted() then raise exception 'Tu cuenta tiene una sanción activa que impide publicar'; end if;
  select * into m from private.media where id = p_media and profile_id = public.my_profile_id() and status = 'ready' for update;
  if m.id is null then raise exception 'Imagen no autorizada o no verificada'; end if;
  if p_category = 'Official Event' and not exists(select 1 from public.profiles where id = public.my_profile_id() and role in ('staff', 'official')) then
    raise exception 'Solo cuentas institucionales';
  end if;
  insert into public.posts(id, profile_id, image_url, caption, location, category, is_anonymous)
  values (pid, case when p_anonymous then null else public.my_profile_id() end, m.image_url, p_caption, p_location, p_category, p_anonymous);
  insert into private.post_authors values (pid, public.my_profile_id(), m.id);
  update private.media set status = 'attached' where id = m.id;
  return pid;
end;
$$;

create or replace function public.set_avatar(p_media uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare m private.media; old_id uuid;
begin
  if not public.is_ready() then raise exception 'Completa el onboarding'; end if;
  if public.is_suspended() then raise exception 'Tu cuenta está suspendida'; end if;
  perform 1 from public.profiles where id = public.my_profile_id() for update;
  select * into m from private.media where id = p_media and profile_id = public.my_profile_id() and status = 'ready' for update;
  if m.id is null then raise exception 'Imagen no autorizada'; end if;
  select media_id into old_id from private.avatar_media where profile_id = public.my_profile_id();
  update private.media set status = 'deleting' where id = old_id;
  insert into private.avatar_media values (public.my_profile_id(), m.id) on conflict(profile_id) do update set media_id = excluded.media_id;
  update public.profiles set avatar_url = m.image_url where id = public.my_profile_id();
  update private.media set status = 'attached' where id = m.id;
end;
$$;

create or replace function public.media_reserve(p_profile uuid, p_size int, p_mime text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare m private.media;
begin
  if not exists(select 1 from public.profiles where id = p_profile and accepted_ic_rules and rules_version = '2026-11-v2') then
    raise exception 'Onboarding requerido';
  end if;
  if public.is_muted(p_profile) then
    raise exception 'Tu cuenta tiene una sanción activa que impide subir imágenes';
  end if;
  perform 1 from public.profiles where id = p_profile for update;
  if (select count(*) from private.media where profile_id = p_profile and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Límite de subidas alcanzado';
  end if;
  insert into private.media(profile_id, staging_key, size_bytes, mime)
  values (p_profile, 'staging/' || gen_random_uuid()::text, p_size, p_mime)
  returning * into m;
  return to_jsonb(m);
end;
$$;

-- 4. RPCs exclusivas de Staff para aplicar y revocar sanciones
create or replace function public.apply_sanction(
  p_profile uuid,
  p_kind text,
  p_reason text,
  p_hours int default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_role text;
  sid uuid := gen_random_uuid();
  exp timestamptz := null;
begin
  if not public.is_staff() or not public.is_ready() then
    raise exception 'Solo staff';
  end if;
  if p_profile = public.my_profile_id() then
    raise exception 'No puedes sancionarte a ti mismo';
  end if;
  select role into target_role from public.profiles where id = p_profile;
  if target_role is null then
    raise exception 'Personaje no encontrado';
  end if;
  if target_role = 'staff' then
    raise exception 'No se puede sancionar a otra cuenta staff desde el panel';
  end if;
  if p_kind not in ('warning', 'mute', 'suspend') then
    raise exception 'Tipo de sanción inválido';
  end if;
  if p_reason is null or length(trim(p_reason)) < 5 or length(trim(p_reason)) > 500 then
    raise exception 'Indica un motivo de entre 5 y 500 caracteres';
  end if;
  if p_hours is not null then
    if p_hours < 1 or p_hours > 8760 then
      raise exception 'La duración debe estar entre 1 y 8760 horas';
    end if;
    exp := now() + make_interval(hours => p_hours);
  end if;

  insert into public.sanctions(id, profile_id, staff_id, kind, reason, expires_at)
  values (sid, p_profile, public.my_profile_id(), p_kind, trim(p_reason), exp);

  insert into public.moderation_log(staff_id, action, target_id, details)
  values (
    public.my_profile_id(),
    'sanction_' || p_kind,
    p_profile,
    jsonb_build_object('sanction_id', sid, 'hours', p_hours, 'reason', left(trim(p_reason), 120))
  );
  return sid;
end;
$$;

create or replace function public.revoke_sanction(p_sanction uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_profile uuid;
begin
  if not public.is_staff() or not public.is_ready() then
    raise exception 'Solo staff';
  end if;
  update public.sanctions
    set revoked_at = now(), revoked_by = public.my_profile_id()
    where id = p_sanction and revoked_at is null
    returning profile_id into target_profile;
  if target_profile is null then
    raise exception 'Sanción no encontrada o ya revocada';
  end if;
  insert into public.moderation_log(staff_id, action, target_id, details)
  values (
    public.my_profile_id(),
    'revoke_sanction',
    target_profile,
    jsonb_build_object('sanction_id', p_sanction)
  );
end;
$$;

-- 5. RPC para vitrina de publicaciones populares (respetando RLS y anonimato)
create or replace function public.get_popular_post_ids(
  p_category text default null,
  p_hashtag text default null,
  p_limit int default 12,
  p_offset int default 0
)
returns table(post_id uuid, likes_count bigint, comments_count bigint, score bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id as post_id,
    coalesce(l.cnt, 0)::bigint as likes_count,
    coalesce(c.cnt, 0)::bigint as comments_count,
    (coalesce(l.cnt, 0) * 2 + coalesce(c.cnt, 0))::bigint as score
  from public.posts p
  left join (
    select post_id, count(*)::bigint as cnt
    from public.post_likes
    group by post_id
  ) l on l.post_id = p.id
  left join (
    select post_id, count(*)::bigint as cnt
    from public.post_comments
    group by post_id
  ) c on c.post_id = p.id
  where public.is_ready()
    and not public.is_suspended()
    and (p_category is null or p_category = '' or p.category = p_category)
    and (p_hashtag is null or p_hashtag = '' or p.hashtags @> array[lower(regexp_replace(p_hashtag, '^#', ''))])
  order by (coalesce(l.cnt, 0) * 2 + coalesce(c.cnt, 0)) desc, p.created_at desc, p.id desc
  limit greatest(1, least(coalesce(p_limit, 12), 50))
  offset greatest(0, coalesce(p_offset, 0));
$$;

-- Permisos explícitos de ejecución
revoke all on function private.extract_hashtags(text), private.extract_mentions(text), private.sync_post_hashtags(), private.sync_post_mentions(), private.sync_comment_mentions() from public, anon, authenticated;
revoke all on function public.is_suspended(uuid), public.is_muted(uuid), public.apply_sanction(uuid, text, text, int), public.revoke_sanction(uuid), public.get_popular_post_ids(text, text, int, int) from public, anon;
grant execute on function public.is_suspended(uuid), public.is_muted(uuid), public.apply_sanction(uuid, text, text, int), public.revoke_sanction(uuid), public.get_popular_post_ids(text, text, int, int) to authenticated;

commit;

-- Publicar tablas de Actividad en Supabase Realtime (nunca private.post_authors).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'post_comments') then
      alter publication supabase_realtime add table public.post_comments;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'follows') then
      alter publication supabase_realtime add table public.follows;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'mentions') then
      alter publication supabase_realtime add table public.mentions;
    end if;
  end if;
end $$;
