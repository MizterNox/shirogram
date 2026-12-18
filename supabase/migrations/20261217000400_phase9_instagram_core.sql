-- Fase 9: Instagram Core (carruseles multi-foto, comentarios en hilo + likes, publicaciones fijadas y pestaña Etiquetados).
begin;

-- 1. Publicaciones fijadas (hasta 3 por perfil)
alter table public.posts
  add column if not exists pinned_at timestamptz;

create index if not exists posts_profile_pinned
  on public.posts(profile_id, pinned_at desc nulls last, created_at desc)
  where profile_id is not null;

-- 2. Carruseles multi-foto (hasta 6 imágenes por publicación)
create table if not exists public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  image_url text not null,
  position smallint not null check (position between 0 and 5),
  created_at timestamptz not null default now(),
  unique (post_id, position)
);

create index if not exists post_media_post_pos
  on public.post_media(post_id, position asc);

create table if not exists private.post_extra_media (
  post_media_id uuid primary key references public.post_media(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  media_id uuid not null unique references private.media(id)
);

create index if not exists post_extra_media_post_idx
  on private.post_extra_media(post_id);

alter table public.post_media enable row level security;
alter table private.post_extra_media enable row level security;

revoke all on public.post_media from public, anon, authenticated;
revoke all on private.post_extra_media from public, anon, authenticated;
grant select on public.post_media to authenticated;

drop policy if exists post_media_read on public.post_media;
create policy post_media_read on public.post_media
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

create or replace function public.create_carousel_post(
  p_media_ids uuid[],
  p_caption text,
  p_location text,
  p_category text,
  p_anonymous boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  pid uuid := gen_random_uuid();
  first_media private.media;
  extra_media private.media;
  mid uuid;
  pm_id uuid;
  idx int := 0;
  total int;
begin
  if not public.is_ready() then
    raise exception 'Completa el onboarding';
  end if;
  if public.is_muted() then
    raise exception 'Tu cuenta tiene una sanción activa que impide publicar';
  end if;
  total := coalesce(cardinality(p_media_ids), 0);
  if total < 1 or total > 6 then
    raise exception 'Selecciona entre 1 y 6 imágenes por publicación';
  end if;
  if p_category = 'Official Event' and not exists (
    select 1 from public.profiles where id = actor and role in ('staff', 'official')
  ) then
    raise exception 'Solo cuentas institucionales';
  end if;

  select * into first_media
  from private.media
  where id = p_media_ids[1]
    and profile_id = actor
    and status = 'ready'
  for update;

  if first_media.id is null then
    raise exception 'Imagen principal no autorizada o no verificada';
  end if;

  insert into public.posts(id, profile_id, image_url, caption, location, category, is_anonymous)
  values (
    pid,
    case when p_anonymous then null else actor end,
    first_media.image_url,
    coalesce(p_caption, ''),
    trim(coalesce(p_location, '')),
    p_category,
    coalesce(p_anonymous, false)
  );

  insert into private.post_authors(post_id, profile_id, media_id)
  values (pid, actor, first_media.id);

  update private.media set status = 'attached' where id = first_media.id;

  insert into public.post_media(post_id, image_url, position)
  values (pid, first_media.image_url, 0);

  if total > 1 then
    for idx in 2..total loop
      mid := p_media_ids[idx];
      select * into extra_media
      from private.media
      where id = mid
        and profile_id = actor
        and status = 'ready'
      for update;

      if extra_media.id is null then
        raise exception 'Una de las imágenes del carrusel no está autorizada o ya fue usada';
      end if;

      pm_id := gen_random_uuid();
      insert into public.post_media(id, post_id, image_url, position)
      values (pm_id, pid, extra_media.image_url, (idx - 1)::smallint);

      insert into private.post_extra_media(post_media_id, post_id, media_id)
      values (pm_id, pid, extra_media.id);

      update private.media set status = 'attached' where id = extra_media.id;
    end loop;
  end if;

  return pid;
end;
$$;

-- Actualizar delete_own_post y moderate para limpiar también imágenes extra del carrusel en R2
create or replace function public.delete_own_post(p_post uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_media uuid;
begin
  if not public.is_ready() then
    raise exception 'Completa el onboarding';
  end if;
  if public.is_suspended() then
    raise exception 'Tu cuenta está suspendida';
  end if;

  select pa.media_id into v_media
  from private.post_authors pa
  where pa.post_id = p_post
    and pa.profile_id = public.my_profile_id()
  for update;

  if v_media is null then
    raise exception 'Solo puedes eliminar tus propias publicaciones';
  end if;

  update private.media
  set status = 'deleting'
  where id = v_media
     or id in (select media_id from private.post_extra_media where post_id = p_post);

  delete from public.posts where id = p_post;
end;
$$;

create or replace function public.moderate(p_action text, p_target uuid, p_value boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() or not public.is_ready() then
    raise exception 'Solo staff';
  end if;
  if p_action = 'delete_post' then
    update private.media
    set status = 'deleting'
    where id = (select media_id from private.post_authors where post_id = p_target)
       or id in (select media_id from private.post_extra_media where post_id = p_target);
    delete from public.posts where id = p_target;
  elsif p_action = 'resolve_report' then
    update public.reports set status = 'resolved' where id = p_target;
  elsif p_action = 'verify' then
    update public.profiles set is_verified = p_value where id = p_target;
  elsif p_action = 'feature' then
    perform pg_advisory_xact_lock(17012026);
    if p_value and not exists (select 1 from public.profiles where id = p_target and role = 'student') then
      raise exception 'Selecciona un estudiante';
    end if;
    if p_value then
      update public.profiles set is_featured = false where is_featured;
    end if;
    update public.profiles set is_featured = p_value where id = p_target;
  else
    raise exception 'Acción inválida';
  end if;
  insert into public.moderation_log(staff_id, action, target_id, details)
  values (public.my_profile_id(), p_action, p_target, jsonb_build_object('value', p_value));
end;
$$;

-- 3. Comentarios en hilo (parent_id) y Me gusta en comentarios
alter table public.post_comments
  add column if not exists parent_id uuid references public.post_comments(id) on delete cascade;

create index if not exists post_comments_parent_idx
  on public.post_comments(parent_id)
  where parent_id is not null;

create or replace function private.validate_comment_parent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  parent_post uuid;
begin
  if new.parent_id is null then
    return new;
  end if;
  select post_id into parent_post
  from public.post_comments
  where id = new.parent_id;
  if parent_post is null or parent_post <> new.post_id then
    raise exception 'El comentario padre debe pertenecer a la misma publicación';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_post_comments_parent on public.post_comments;
create trigger trg_post_comments_parent
  before insert on public.post_comments
  for each row execute function private.validate_comment_parent();

create table if not exists public.comment_likes (
  comment_id uuid not null references public.post_comments(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, profile_id)
);

create index if not exists comment_likes_comment_idx
  on public.comment_likes(comment_id);

alter table public.comment_likes enable row level security;
revoke all on public.comment_likes from public, anon, authenticated;
grant select, insert, delete on public.comment_likes to authenticated;

drop policy if exists comment_likes_read on public.comment_likes;
create policy comment_likes_read on public.comment_likes
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

drop policy if exists comment_likes_add on public.comment_likes;
create policy comment_likes_add on public.comment_likes
  for insert to authenticated
  with check (
    public.is_ready()
    and not public.is_muted()
    and profile_id = public.my_profile_id()
  );

drop policy if exists comment_likes_remove on public.comment_likes;
create policy comment_likes_remove on public.comment_likes
  for delete to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and profile_id = public.my_profile_id()
  );

-- 4. Fijar publicaciones en perfil (hasta 3) + pestaña Etiquetados (sin confesiones)
create or replace function public.toggle_pin_post(p_post uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  current_pin timestamptz;
  pinned_count int;
begin
  if not public.is_ready() or public.is_suspended() then
    raise exception 'Acceso no permitido';
  end if;

  select pinned_at into current_pin
  from public.posts
  where id = p_post
    and profile_id = actor
    and not is_anonymous
  for update;

  if not found then
    raise exception 'Solo puedes fijar tus propias publicaciones visibles';
  end if;

  if current_pin is not null then
    update public.posts set pinned_at = null where id = p_post;
    return false;
  end if;

  select count(*)::int into pinned_count
  from public.posts
  where profile_id = actor
    and pinned_at is not null;

  if pinned_count >= 3 then
    raise exception 'Puedes fijar como máximo 3 publicaciones en tu perfil';
  end if;

  update public.posts set pinned_at = now() where id = p_post;
  return true;
end;
$$;

create or replace function public.get_tagged_post_ids(
  p_profile uuid,
  p_limit int default 24,
  p_offset int default 0
)
returns table(post_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from public.posts p
  join public.mentions m on m.post_id = p.id
  where public.is_ready()
    and not public.is_suspended()
    and m.mentioned_profile_id = p_profile
    and m.source_kind = 'post'
    and p.profile_id is not null
    and not p.is_anonymous
  group by p.id, p.created_at
  order by p.created_at desc, p.id desc
  limit greatest(1, least(coalesce(p_limit, 24), 50))
  offset greatest(0, coalesce(p_offset, 0));
$$;

revoke all on function private.validate_comment_parent() from public, anon, authenticated;
revoke all on function
  public.create_carousel_post(uuid[], text, text, text, boolean),
  public.toggle_pin_post(uuid),
  public.get_tagged_post_ids(uuid, int, int)
from public, anon;

grant execute on function
  public.create_carousel_post(uuid[], text, text, text, boolean),
  public.toggle_pin_post(uuid),
  public.get_tagged_post_ids(uuid, int, int)
to authenticated;

commit;
