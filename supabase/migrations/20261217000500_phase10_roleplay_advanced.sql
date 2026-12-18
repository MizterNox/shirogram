-- Fase 10: Experiencia Roleplay Avanzada (ShiroNotes 24h, Estado en el campus, Banner de perfil,
-- Amigos Cercanos, Historias Destacadas/Highlights, Vínculos IC mutuos e Insights privados).
begin;

-- 1. Ubicación / Estado IC en el campus y Banner de perfil
alter table public.profiles
  add column if not exists banner_url text,
  add column if not exists campus_status text not null default '' check (length(campus_status) <= 60);

grant update(campus_status) on public.profiles to authenticated;

create table if not exists private.banner_media (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  media_id uuid not null unique references private.media(id)
);

alter table private.banner_media enable row level security;
revoke all on private.banner_media from public, anon, authenticated;

create or replace function public.set_banner(p_media uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  m private.media;
  old_id uuid;
begin
  if not public.is_ready() then
    raise exception 'Completa el onboarding';
  end if;
  if public.is_suspended() then
    raise exception 'Tu cuenta está suspendida';
  end if;
  perform 1 from public.profiles where id = actor for update;
  select * into m
  from private.media
  where id = p_media and profile_id = actor and status = 'ready'
  for update;
  if m.id is null then
    raise exception 'Imagen no autorizada';
  end if;

  select media_id into old_id from private.banner_media where profile_id = actor;
  if old_id is not null then
    update private.media set status = 'deleting' where id = old_id;
  end if;

  insert into private.banner_media(profile_id, media_id)
  values (actor, m.id)
  on conflict (profile_id) do update set media_id = excluded.media_id;

  update public.profiles set banner_url = m.image_url where id = actor;
  update private.media set status = 'attached' where id = m.id;
end;
$$;

create or replace function public.clear_banner()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  old_id uuid;
begin
  if not public.is_ready() or public.is_suspended() then
    raise exception 'Acceso no permitido';
  end if;
  select media_id into old_id from private.banner_media where profile_id = actor;
  if old_id is not null then
    update private.media set status = 'deleting' where id = old_id;
    delete from private.banner_media where profile_id = actor;
  end if;
  update public.profiles set banner_url = null where id = actor;
end;
$$;

-- 2. ShiroNotes (Notas 24h encima de Direct)
create table if not exists public.shiro_notes (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  content text not null check (length(trim(content)) between 1 and 60),
  mood text not null default 'campus' check (mood in ('campus', 'music', 'study', 'club', 'night')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index if not exists shiro_notes_expires_idx
  on public.shiro_notes(expires_at desc);

alter table public.shiro_notes enable row level security;
revoke all on public.shiro_notes from public, anon, authenticated;
grant select, delete on public.shiro_notes to authenticated;

drop policy if exists shiro_notes_read on public.shiro_notes;
create policy shiro_notes_read on public.shiro_notes
  for select to authenticated
  using (public.is_ready() and not public.is_suspended() and expires_at > now());

drop policy if exists shiro_notes_remove on public.shiro_notes;
create policy shiro_notes_remove on public.shiro_notes
  for delete to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and (profile_id = public.my_profile_id() or public.is_staff())
  );

create or replace function public.set_shiro_note(
  p_content text,
  p_mood text default 'campus'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  clean text := trim(coalesce(p_content, ''));
begin
  if not public.is_ready() then
    raise exception 'Completa el onboarding';
  end if;
  if public.is_muted() then
    raise exception 'Tu cuenta tiene una sanción activa';
  end if;
  if length(clean) < 1 or length(clean) > 60 then
    raise exception 'Tu nota debe tener entre 1 y 60 caracteres';
  end if;
  if p_mood not in ('campus', 'music', 'study', 'club', 'night') then
    raise exception 'Estado inválido';
  end if;

  insert into public.shiro_notes(profile_id, content, mood, created_at, expires_at)
  values (actor, clean, p_mood, now(), now() + interval '24 hours')
  on conflict (profile_id) do update
    set content = excluded.content,
        mood = excluded.mood,
        created_at = now(),
        expires_at = now() + interval '24 hours';
end;
$$;

-- 3. Amigos Cercanos + audiencia en Stories
create table if not exists public.close_friends (
  owner_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, friend_id),
  check (owner_id <> friend_id)
);

create index if not exists close_friends_friend_idx
  on public.close_friends(friend_id);

alter table public.close_friends enable row level security;
revoke all on public.close_friends from public, anon, authenticated;
grant select, insert, delete on public.close_friends to authenticated;

drop policy if exists close_friends_own_read on public.close_friends;
create policy close_friends_own_read on public.close_friends
  for select to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and owner_id = public.my_profile_id()
  );

drop policy if exists close_friends_own_add on public.close_friends;
create policy close_friends_own_add on public.close_friends
  for insert to authenticated
  with check (
    public.is_ready()
    and not public.is_suspended()
    and owner_id = public.my_profile_id()
    and friend_id <> public.my_profile_id()
  );

drop policy if exists close_friends_own_remove on public.close_friends;
create policy close_friends_own_remove on public.close_friends
  for delete to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and owner_id = public.my_profile_id()
  );

create or replace function public.is_close_friend_of(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.close_friends cf
    where cf.owner_id = p_owner
      and cf.friend_id = public.my_profile_id()
  );
$$;

alter table public.stories
  add column if not exists audience text not null default 'all' check (audience in ('all', 'close_friends'));

drop policy if exists stories_read on public.stories;
create policy stories_read on public.stories
  for select to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and expires_at > now()
    and (
      audience = 'all'
      or profile_id = public.my_profile_id()
      or public.is_staff()
      or public.is_close_friend_of(stories.profile_id)
    )
  );

drop function if exists public.create_story(text, uuid, text, text, text, text[]);
create or replace function public.create_story(
  p_kind text,
  p_media uuid default null,
  p_caption text default '',
  p_bg text default 'sky',
  p_question text default null,
  p_options text[] default null,
  p_audience text default 'all'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  m private.media;
  sid uuid := gen_random_uuid();
  clean_caption text := trim(coalesce(p_caption, ''));
  clean_question text := nullif(trim(coalesce(p_question, '')), '');
  clean_options text[];
  opt text;
begin
  if not public.is_ready() then raise exception 'Completa el onboarding'; end if;
  if public.is_muted() then raise exception 'Tu cuenta tiene una sanción activa que impide publicar historias'; end if;
  if p_kind not in ('photo', 'text', 'poll') then raise exception 'Tipo de historia inválido'; end if;
  if p_bg not in ('sky', 'lavender', 'academy', 'midnight') then raise exception 'Estilo de fondo inválido'; end if;
  if p_audience not in ('all', 'close_friends') then raise exception 'Audiencia inválida'; end if;
  if length(clean_caption) > 300 then raise exception 'El texto supera el límite de 300 caracteres'; end if;

  if (select count(*) from public.stories where profile_id = actor and expires_at > now()) >= 10 then
    raise exception 'Límite de 10 historias activas alcanzado';
  end if;

  if p_kind = 'photo' then
    if p_media is null then raise exception 'Selecciona una imagen'; end if;
    select * into m from private.media where id = p_media and profile_id = actor and status = 'ready' for update;
    if m.id is null then raise exception 'Imagen no autorizada o no verificada'; end if;
    insert into public.stories(id, profile_id, kind, image_url, caption, bg_style, audience)
    values (sid, actor, 'photo', m.image_url, clean_caption, p_bg, p_audience);
    insert into private.story_media(story_id, media_id) values (sid, m.id);
    update private.media set status = 'attached' where id = m.id;
  elsif p_kind = 'text' then
    if length(clean_caption) < 1 then raise exception 'Escribe una frase para tu historia'; end if;
    insert into public.stories(id, profile_id, kind, caption, bg_style, audience)
    values (sid, actor, 'text', clean_caption, p_bg, p_audience);
  else
    if clean_question is null or length(clean_question) < 3 or length(clean_question) > 140 then
      raise exception 'Escribe una pregunta de entre 3 y 140 caracteres';
    end if;
    if p_options is null or cardinality(p_options) < 2 or cardinality(p_options) > 4 then
      raise exception 'La encuesta debe tener entre 2 y 4 opciones';
    end if;
    clean_options := '{}'::text[];
    foreach opt in array p_options loop
      if trim(coalesce(opt, '')) = '' or length(trim(opt)) > 60 then
        raise exception 'Cada opción debe tener entre 1 y 60 caracteres';
      end if;
      clean_options := array_append(clean_options, trim(opt));
    end loop;
    insert into public.stories(id, profile_id, kind, caption, bg_style, poll_question, poll_options, audience)
    values (sid, actor, 'poll', clean_caption, p_bg, clean_question, clean_options, p_audience);
  end if;

  return sid;
end;
$$;

-- 4. Historias Destacadas (Highlights permanentes en el perfil)
create table if not exists public.story_highlights (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 24),
  icon text not null default 'sparkles' check (icon in ('sparkles', 'camera', 'heart', 'music', 'crown', 'flame')),
  created_at timestamptz not null default now()
);

create index if not exists story_highlights_profile_idx
  on public.story_highlights(profile_id, created_at desc);

create table if not exists public.highlight_items (
  id uuid primary key default gen_random_uuid(),
  highlight_id uuid not null references public.story_highlights(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('photo', 'text')),
  image_url text,
  caption text not null default '' check (length(caption) <= 300),
  bg_style text not null default 'sky' check (bg_style in ('sky', 'lavender', 'academy', 'midnight')),
  created_at timestamptz not null default now(),
  check ((kind = 'photo' and image_url is not null) or (kind = 'text' and length(trim(caption)) >= 1))
);

create index if not exists highlight_items_hl_idx
  on public.highlight_items(highlight_id, created_at asc);

create table if not exists private.highlight_media (
  item_id uuid primary key references public.highlight_items(id) on delete cascade,
  media_id uuid not null unique references private.media(id)
);

alter table public.story_highlights enable row level security;
alter table public.highlight_items enable row level security;
alter table private.highlight_media enable row level security;

revoke all on public.story_highlights, public.highlight_items from public, anon, authenticated;
revoke all on private.highlight_media from public, anon, authenticated;
grant select on public.story_highlights, public.highlight_items to authenticated;

drop policy if exists story_highlights_read on public.story_highlights;
create policy story_highlights_read on public.story_highlights
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

drop policy if exists highlight_items_read on public.highlight_items;
create policy highlight_items_read on public.highlight_items
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

create or replace function public.save_story_to_highlight(
  p_story uuid,
  p_title text,
  p_icon text default 'sparkles'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  clean_title text := trim(coalesce(p_title, ''));
  s public.stories;
  hl_id uuid;
  item_id uuid := gen_random_uuid();
  s_media uuid;
begin
  if not public.is_ready() or public.is_suspended() then
    raise exception 'Acceso no permitido';
  end if;
  if length(clean_title) < 1 or length(clean_title) > 24 then
    raise exception 'El título de la destacada debe tener entre 1 y 24 caracteres';
  end if;
  if p_icon not in ('sparkles', 'camera', 'heart', 'music', 'crown', 'flame') then
    raise exception 'Icono inválido';
  end if;

  select * into s
  from public.stories
  where id = p_story
    and profile_id = actor
    and expires_at > now();

  if s.id is null then
    raise exception 'Solo puedes destacar tus propias historias activas';
  end if;
  if s.audience <> 'all' then
    raise exception 'Las historias de Amigos Cercanos no se pueden fijar como destacadas públicas';
  end if;

  select id into hl_id
  from public.story_highlights
  where profile_id = actor and lower(title) = lower(clean_title)
  limit 1;

  if hl_id is null then
    if (select count(*) from public.story_highlights where profile_id = actor) >= 8 then
      raise exception 'Puedes tener hasta 8 colecciones destacadas en tu perfil';
    end if;
    hl_id := gen_random_uuid();
    insert into public.story_highlights(id, profile_id, title, icon)
    values (hl_id, actor, clean_title, p_icon);
  end if;

  insert into public.highlight_items(id, highlight_id, profile_id, kind, image_url, caption, bg_style)
  values (
    item_id,
    hl_id,
    actor,
    case when s.kind = 'photo' then 'photo' else 'text' end,
    case when s.kind = 'photo' then s.image_url else null end,
    case
      when s.kind = 'poll' then coalesce(s.poll_question, s.caption, 'Encuesta')
      else s.caption
    end,
    s.bg_style
  );

  if s.kind = 'photo' then
    select media_id into s_media from private.story_media where story_id = s.id;
    if s_media is not null then
      delete from private.story_media where story_id = s.id;
      insert into private.highlight_media(item_id, media_id)
      values (item_id, s_media)
      on conflict do nothing;
    end if;
  end if;

  return hl_id;
end;
$$;

create or replace function public.delete_highlight(p_highlight uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  owner_id uuid;
begin
  if not public.is_ready() or public.is_suspended() then
    raise exception 'Acceso no permitido';
  end if;
  select profile_id into owner_id from public.story_highlights where id = p_highlight;
  if owner_id is null then
    raise exception 'Destacada no encontrada';
  end if;
  if owner_id <> actor and not public.is_staff() then
    raise exception 'No puedes eliminar esta destacada';
  end if;

  update private.media
  set status = 'deleting'
  where id in (
    select hm.media_id
    from private.highlight_media hm
    join public.highlight_items hi on hi.id = hm.item_id
    where hi.highlight_id = p_highlight
  );

  delete from public.story_highlights where id = p_highlight;
end;
$$;

-- Proteger medios de Highlights en la limpieza automática de R2
create or replace function public.media_cleanup_list()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  update private.media m
    set status = 'deleting'
    from private.story_media sm
    join public.stories s on s.id = sm.story_id
    where m.id = sm.media_id
      and s.expires_at < now()
      and m.status = 'attached'
      and not exists (select 1 from private.highlight_media hm where hm.media_id = m.id);

  delete from public.stories where expires_at < now() - interval '1 hour';

  with candidates as (
    select id
    from private.media
    where status = 'deleting'
       or (status in ('pending', 'ready') and created_at < now() - interval '24 hours')
    order by created_at
    limit 100
    for update skip locked
  ),
  claimed as (
    update private.media
    set status = 'deleting'
    where id in (select id from candidates)
    returning *
  )
  select coalesce(jsonb_agg(to_jsonb(claimed)), '[]'::jsonb) into result from claimed;

  return result;
end;
$$;

-- 5. Vínculos / Relaciones IC con confirmación mutua
create table if not exists public.character_links (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  relation_type text not null check (relation_type in ('best_friend', 'rival', 'partner', 'clubmate', 'sibling')),
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  check (requester_id <> addressee_id)
);

create unique index if not exists character_links_pair_unique
  on public.character_links (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

alter table public.character_links enable row level security;
revoke all on public.character_links from public, anon, authenticated;
grant select on public.character_links to authenticated;

drop policy if exists character_links_read on public.character_links;
create policy character_links_read on public.character_links
  for select to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and (
      status = 'accepted'
      or requester_id = public.my_profile_id()
      or addressee_id = public.my_profile_id()
    )
  );

create or replace function public.request_character_link(
  p_target uuid,
  p_relation text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  lid uuid := gen_random_uuid();
begin
  if not public.is_ready() then
    raise exception 'Completa el onboarding';
  end if;
  if public.is_muted() then
    raise exception 'Tu cuenta tiene una sanción activa';
  end if;
  if p_target is null or p_target = actor then
    raise exception 'Selecciona otro personaje';
  end if;
  if p_relation not in ('best_friend', 'rival', 'partner', 'clubmate', 'sibling') then
    raise exception 'Tipo de vínculo IC inválido';
  end if;
  if not exists (select 1 from public.profiles where id = p_target and accepted_ic_rules) then
    raise exception 'Personaje no disponible';
  end if;

  if exists (
    select 1 from public.character_links
    where least(requester_id, addressee_id) = least(actor, p_target)
      and greatest(requester_id, addressee_id) = greatest(actor, p_target)
  ) then
    raise exception 'Ya existe un vínculo o solicitud activa con este personaje';
  end if;

  insert into public.character_links(id, requester_id, addressee_id, relation_type, status)
  values (lid, actor, p_target, p_relation, 'pending');

  return lid;
end;
$$;

create or replace function public.respond_character_link(
  p_link uuid,
  p_accept boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
begin
  if not public.is_ready() or public.is_suspended() then
    raise exception 'Acceso no permitido';
  end if;
  if not exists (
    select 1 from public.character_links
    where id = p_link and addressee_id = actor and status = 'pending'
  ) then
    raise exception 'Solicitud de vínculo no encontrada';
  end if;

  if p_accept then
    update public.character_links set status = 'accepted' where id = p_link;
  else
    delete from public.character_links where id = p_link;
  end if;
end;
$$;

create or replace function public.remove_character_link(p_link uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
begin
  if not public.is_ready() or public.is_suspended() then
    raise exception 'Acceso no permitido';
  end if;
  delete from public.character_links
  where id = p_link
    and (requester_id = actor or addressee_id = actor or public.is_staff());
  if not found then
    raise exception 'Vínculo no encontrado';
  end if;
end;
$$;

-- 6. Insights privados del personaje (solo para el dueño)
create or replace function public.get_my_insights()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  v_posts int := 0;
  v_likes int := 0;
  v_comments int := 0;
  v_saves int := 0;
  v_story_views int := 0;
  v_top jsonb;
begin
  if not public.is_ready() or public.is_suspended() then
    raise exception 'Acceso no permitido';
  end if;

  select count(*)::int into v_posts
  from public.posts where profile_id = actor;

  select count(*)::int into v_likes
  from public.post_likes l
  join public.posts p on p.id = l.post_id
  where p.profile_id = actor;

  select count(*)::int into v_comments
  from public.post_comments c
  join public.posts p on p.id = c.post_id
  where p.profile_id = actor;

  select count(*)::int into v_saves
  from public.post_bookmarks b
  join public.posts p on p.id = b.post_id
  where p.profile_id = actor;

  select count(*)::int into v_story_views
  from public.story_views sv
  join public.stories s on s.id = sv.story_id
  where s.profile_id = actor and sv.profile_id <> actor;

  select to_jsonb(t) into v_top
  from (
    select
      p.id,
      p.image_url,
      left(p.caption, 90) as caption,
      (select count(*)::int from public.post_likes l where l.post_id = p.id) as likes_count,
      (select count(*)::int from public.post_comments c where c.post_id = p.id) as comments_count
    from public.posts p
    where p.profile_id = actor
    order by
      ((select count(*) from public.post_likes l where l.post_id = p.id) * 2
       + (select count(*) from public.post_comments c where c.post_id = p.id)) desc,
      p.created_at desc
    limit 1
  ) t;

  return jsonb_build_object(
    'total_posts', v_posts,
    'total_likes', v_likes,
    'total_comments', v_comments,
    'total_saves', v_saves,
    'story_views', v_story_views,
    'top_post', v_top
  );
end;
$$;

revoke all on function
  public.set_banner(uuid),
  public.clear_banner(),
  public.set_shiro_note(text, text),
  public.is_close_friend_of(uuid),
  public.create_story(text, uuid, text, text, text, text[], text),
  public.save_story_to_highlight(uuid, text, text),
  public.delete_highlight(uuid),
  public.request_character_link(uuid, text),
  public.respond_character_link(uuid, boolean),
  public.remove_character_link(uuid),
  public.get_my_insights()
from public, anon;

grant execute on function
  public.set_banner(uuid),
  public.clear_banner(),
  public.set_shiro_note(text, text),
  public.is_close_friend_of(uuid),
  public.create_story(text, uuid, text, text, text, text[], text),
  public.save_story_to_highlight(uuid, text, text),
  public.delete_highlight(uuid),
  public.request_character_link(uuid, text),
  public.respond_character_link(uuid, boolean),
  public.remove_character_link(uuid),
  public.get_my_insights()
to authenticated;

commit;
