-- SHIROGRAM · Fase 3: Shirogram Stories (24h con fotos, frases y encuestas) y Shirogram Direct (mensajería privada IC).

-- 1. Shirogram Stories (24 horas)
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('photo', 'text', 'poll')),
  image_url text,
  caption text not null default '' check (length(caption) <= 300),
  bg_style text not null default 'sky' check (bg_style in ('sky', 'lavender', 'academy', 'midnight')),
  poll_question text check (poll_question is null or length(trim(poll_question)) between 3 and 140),
  poll_options text[] check (poll_options is null or (cardinality(poll_options) between 2 and 4)),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  check (
    (kind = 'photo' and image_url is not null)
    or (kind = 'text' and length(trim(caption)) >= 1)
    or (kind = 'poll' and poll_question is not null and poll_options is not null)
  )
);

create index if not exists stories_active_idx on public.stories(expires_at desc, created_at desc);
create index if not exists stories_profile_idx on public.stories(profile_id, expires_at desc);

create table if not exists private.story_media (
  story_id uuid primary key references public.stories(id) on delete cascade,
  media_id uuid not null unique references private.media(id)
);

create table if not exists public.story_poll_votes (
  story_id uuid not null references public.stories(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  option_index smallint not null check (option_index between 0 and 3),
  created_at timestamptz not null default now(),
  primary key (story_id, profile_id)
);

create index if not exists story_poll_votes_story_idx on public.story_poll_votes(story_id);

create table if not exists public.story_views (
  story_id uuid not null references public.stories(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (story_id, profile_id)
);

create index if not exists story_views_story_idx on public.story_views(story_id);

alter table public.stories enable row level security;
alter table private.story_media enable row level security;
alter table public.story_poll_votes enable row level security;
alter table public.story_views enable row level security;

revoke all on public.stories, public.story_poll_votes, public.story_views from public, anon, authenticated;
revoke all on private.story_media from public, anon, authenticated;

grant select on public.stories to authenticated;
grant select on public.story_poll_votes to authenticated;
grant select, insert on public.story_views to authenticated;

create policy stories_read on public.stories
  for select to authenticated
  using (public.is_ready() and not public.is_suspended() and expires_at > now());

create policy story_votes_read on public.story_poll_votes
  for select to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and exists (select 1 from public.stories s where s.id = story_id and s.expires_at > now())
  );

create policy story_views_read on public.story_views
  for select to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and (
      profile_id = public.my_profile_id()
      or exists (select 1 from public.stories s where s.id = story_id and s.profile_id = public.my_profile_id())
    )
  );

create policy story_views_add on public.story_views
  for insert to authenticated
  with check (
    public.is_ready()
    and not public.is_suspended()
    and profile_id = public.my_profile_id()
    and exists (select 1 from public.stories s where s.id = story_id and s.expires_at > now())
  );

create or replace function public.create_story(
  p_kind text,
  p_media uuid default null,
  p_caption text default '',
  p_bg text default 'sky',
  p_question text default null,
  p_options text[] default null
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
  if length(clean_caption) > 300 then raise exception 'El texto supera el límite de 300 caracteres'; end if;

  if (select count(*) from public.stories where profile_id = actor and expires_at > now()) >= 10 then
    raise exception 'Límite de 10 historias activas alcanzado';
  end if;

  if p_kind = 'photo' then
    if p_media is null then raise exception 'Selecciona una imagen'; end if;
    select * into m from private.media where id = p_media and profile_id = actor and status = 'ready' for update;
    if m.id is null then raise exception 'Imagen no autorizada o no verificada'; end if;
    insert into public.stories(id, profile_id, kind, image_url, caption, bg_style)
    values (sid, actor, 'photo', m.image_url, clean_caption, p_bg);
    insert into private.story_media(story_id, media_id) values (sid, m.id);
    update private.media set status = 'attached' where id = m.id;
  elsif p_kind = 'text' then
    if length(clean_caption) < 1 then raise exception 'Escribe una frase para tu historia'; end if;
    insert into public.stories(id, profile_id, kind, caption, bg_style)
    values (sid, actor, 'text', clean_caption, p_bg);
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
    insert into public.stories(id, profile_id, kind, caption, bg_style, poll_question, poll_options)
    values (sid, actor, 'poll', clean_caption, p_bg, clean_question, clean_options);
  end if;

  return sid;
end;
$$;

create or replace function public.delete_story(p_story uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  owner_id uuid;
begin
  if not public.is_ready() or public.is_suspended() then raise exception 'Acceso no permitido'; end if;
  select profile_id into owner_id from public.stories where id = p_story;
  if owner_id is null then raise exception 'Historia no encontrada'; end if;
  if owner_id <> actor and not public.is_staff() then raise exception 'No puedes eliminar esta historia'; end if;

  update private.media
    set status = 'deleting'
    where id = (select media_id from private.story_media where story_id = p_story);

  delete from public.stories where id = p_story;

  if owner_id <> actor then
    insert into public.moderation_log(staff_id, action, target_id, details)
    values (actor, 'delete_story', p_story, jsonb_build_object('owner_id', owner_id));
  end if;
end;
$$;

create or replace function public.vote_story_poll(p_story uuid, p_option smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  opts text[];
begin
  if not public.is_ready() then raise exception 'Completa el onboarding'; end if;
  if public.is_muted() then raise exception 'Tu cuenta tiene una sanción activa que impide votar'; end if;
  select poll_options into opts
  from public.stories
  where id = p_story and kind = 'poll' and expires_at > now();
  if opts is null then raise exception 'Encuesta no disponible o expirada'; end if;
  if p_option is null or p_option < 0 or p_option >= cardinality(opts) then
    raise exception 'Opción de encuesta inválida';
  end if;

  insert into public.story_poll_votes(story_id, profile_id, option_index)
  values (p_story, actor, p_option)
  on conflict (story_id, profile_id) do update
    set option_index = excluded.option_index, created_at = now();
end;
$$;

-- Extender limpieza de R2 para retirar automáticamente medios de historias expiradas (24h)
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
      and m.status = 'attached';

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

-- 2. Shirogram Direct (Mensajería privada IC 1 a 1)
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  participant_a uuid not null references public.profiles(id) on delete cascade,
  participant_b uuid not null references public.profiles(id) on delete cascade,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (participant_a < participant_b),
  unique (participant_a, participant_b)
);

create index if not exists conversations_a_idx on public.conversations(participant_a, last_message_at desc);
create index if not exists conversations_b_idx on public.conversations(participant_b, last_message_at desc);

create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (length(trim(content)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists direct_messages_conv_created
  on public.direct_messages(conversation_id, created_at desc);

create or replace function private.touch_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations
    set last_message_at = new.created_at
    where id = new.conversation_id;
  return new;
end;
$$;

create trigger trg_direct_messages_touch
  after insert on public.direct_messages
  for each row execute function private.touch_conversation();

alter table public.conversations enable row level security;
alter table public.direct_messages enable row level security;

revoke all on public.conversations, public.direct_messages from public, anon, authenticated;
grant select on public.conversations to authenticated;
grant select, insert on public.direct_messages to authenticated;

create policy conversations_read on public.conversations
  for select to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and (participant_a = public.my_profile_id() or participant_b = public.my_profile_id())
  );

create policy direct_messages_read on public.direct_messages
  for select to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (c.participant_a = public.my_profile_id() or c.participant_b = public.my_profile_id())
    )
  );

create policy direct_messages_add on public.direct_messages
  for insert to authenticated
  with check (
    public.is_ready()
    and not public.is_muted()
    and sender_id = public.my_profile_id()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (c.participant_a = public.my_profile_id() or c.participant_b = public.my_profile_id())
    )
  );

create or replace function public.open_conversation(p_other uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  a uuid;
  b uuid;
  cid uuid;
begin
  if not public.is_ready() then raise exception 'Completa el onboarding'; end if;
  if public.is_muted() then raise exception 'Tu cuenta tiene una sanción activa que impide iniciar mensajes'; end if;
  if p_other is null or p_other = actor then raise exception 'Selecciona otro personaje'; end if;
  if not exists (select 1 from public.profiles where id = p_other and accepted_ic_rules) then
    raise exception 'Personaje no disponible';
  end if;

  if actor < p_other then
    a := actor; b := p_other;
  else
    a := p_other; b := actor;
  end if;

  insert into public.conversations(participant_a, participant_b)
  values (a, b)
  on conflict (participant_a, participant_b) do nothing;

  select id into cid from public.conversations where participant_a = a and participant_b = b;
  return cid;
end;
$$;

-- Permisos explícitos de ejecución
revoke all on function private.touch_conversation() from public, anon, authenticated;
revoke all on function public.create_story(text, uuid, text, text, text, text[]), public.delete_story(uuid), public.vote_story_poll(uuid, smallint), public.open_conversation(uuid) from public, anon;
grant execute on function public.create_story(text, uuid, text, text, text, text[]), public.delete_story(uuid), public.vote_story_poll(uuid, smallint), public.open_conversation(uuid) to authenticated;

-- Publicar historias y mensajes directos en Supabase Realtime (RLS filtra por participante)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stories') then
      alter publication supabase_realtime add table public.stories;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'direct_messages') then
      alter publication supabase_realtime add table public.direct_messages;
    end if;
  end if;
end $$;
