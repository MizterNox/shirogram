-- Fase 5: Pulido UX/UI de la experiencia social base.
-- Guardados privados (bookmarks), feed Siguiendo, edición/eliminación propia de publicaciones y endurecimiento de comentarios.
begin;

alter table public.posts
  add column if not exists updated_at timestamptz;

create table if not exists public.post_bookmarks (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, post_id)
);

create index if not exists post_bookmarks_profile_created
  on public.post_bookmarks(profile_id, created_at desc);

alter table public.post_bookmarks enable row level security;
revoke all on public.post_bookmarks from public, anon, authenticated;
grant select, insert, delete on public.post_bookmarks to authenticated;

drop policy if exists bookmarks_read on public.post_bookmarks;
create policy bookmarks_read on public.post_bookmarks
  for select to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and profile_id = public.my_profile_id()
  );

drop policy if exists bookmarks_add on public.post_bookmarks;
create policy bookmarks_add on public.post_bookmarks
  for insert to authenticated
  with check (
    public.is_ready()
    and not public.is_suspended()
    and profile_id = public.my_profile_id()
  );

drop policy if exists bookmarks_remove on public.post_bookmarks;
create policy bookmarks_remove on public.post_bookmarks
  for delete to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and profile_id = public.my_profile_id()
  );

drop policy if exists comments_remove on public.post_comments;
create policy comments_remove on public.post_comments
  for delete to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and (profile_id = public.my_profile_id() or public.is_staff())
  );

create or replace function public.get_following_post_ids(
  p_limit int default 12,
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
  where public.is_ready()
    and not public.is_suspended()
    and p.profile_id is not null
    and not p.is_anonymous
    and exists (
      select 1
      from public.follows f
      where f.follower_id = public.my_profile_id()
        and f.following_id = p.profile_id
    )
  order by p.created_at desc, p.id desc
  limit greatest(1, least(coalesce(p_limit, 12), 50))
  offset greatest(0, coalesce(p_offset, 0));
$$;

create or replace function public.edit_own_post(
  p_post uuid,
  p_caption text,
  p_location text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caption text := coalesce(p_caption, '');
  v_location text := trim(coalesce(p_location, ''));
  v_is_anonymous boolean;
  v_profile_id uuid;
begin
  if not public.is_ready() then
    raise exception 'Completa el onboarding';
  end if;
  if public.is_muted() then
    raise exception 'Tu cuenta tiene una sanción activa que impide editar publicaciones';
  end if;
  if length(v_caption) > 2200 then
    raise exception 'La descripción supera los 2200 caracteres';
  end if;
  if length(v_location) > 80 then
    raise exception 'La ubicación supera los 80 caracteres';
  end if;

  if not exists (
    select 1
    from private.post_authors pa
    where pa.post_id = p_post
      and pa.profile_id = public.my_profile_id()
  ) then
    raise exception 'Solo puedes editar tus propias publicaciones';
  end if;

  update public.posts
  set caption = v_caption,
      location = v_location,
      updated_at = now()
  where id = p_post
  returning is_anonymous, profile_id into v_is_anonymous, v_profile_id;

  if not found then
    raise exception 'Publicación no encontrada';
  end if;

  insert into public.mentions(mentioned_profile_id, actor_profile_id, post_id, comment_id, source_kind)
  select
    p.id,
    case when v_is_anonymous then null else v_profile_id end,
    p_post,
    null,
    'post'
  from public.profiles p
  where p.username = any(private.extract_mentions(v_caption))
    and p.id is distinct from public.my_profile_id()
  on conflict do nothing;
end;
$$;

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
  where id = v_media;

  delete from public.posts
  where id = p_post;
end;
$$;

revoke all on function
  public.get_following_post_ids(int, int),
  public.edit_own_post(uuid, text, text),
  public.delete_own_post(uuid)
from public, anon;

grant execute on function
  public.get_following_post_ids(int, int),
  public.edit_own_post(uuid, text, text),
  public.delete_own_post(uuid)
to authenticated;

commit;
