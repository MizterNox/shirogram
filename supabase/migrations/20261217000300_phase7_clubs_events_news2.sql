-- Fase 7: Vida Escolar Interactiva (Directorio de Clubes y Pandillas, Eventos IC + RSVP, Shirogane News 2.0).
begin;

-- 1. Directorio de Clubes y Pandillas de Shirogane Academy
create table if not exists public.academy_groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (length(trim(name)) between 2 and 60),
  kind text not null check (kind in ('club', 'gang')),
  description text not null default '' check (length(description) <= 500),
  hashtag text not null default '' check (hashtag = '' or hashtag ~ '^[a-z0-9_]{1,40}$'),
  meeting_info text not null default '' check (length(meeting_info) <= 120),
  leader_profile_id uuid references public.profiles(id) on delete set null,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists academy_groups_kind_name
  on public.academy_groups(kind, name);

alter table public.academy_groups enable row level security;
revoke all on public.academy_groups from public, anon, authenticated;
grant select on public.academy_groups to authenticated;

drop policy if exists academy_groups_read on public.academy_groups;
create policy academy_groups_read on public.academy_groups
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

create or replace function public.save_academy_group(
  p_id uuid default null,
  p_slug text default '',
  p_name text default '',
  p_kind text default 'club',
  p_description text default '',
  p_hashtag text default '',
  p_meeting_info text default '',
  p_leader uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  clean_slug text := lower(regexp_replace(trim(coalesce(p_slug, '')), '[^a-z0-9-]+', '-', 'g'));
  clean_name text := trim(coalesce(p_name, ''));
  clean_desc text := trim(coalesce(p_description, ''));
  clean_tag text := lower(regexp_replace(trim(coalesce(p_hashtag, '')), '^#+', ''));
  clean_meet text := trim(coalesce(p_meeting_info, ''));
  gid uuid := coalesce(p_id, gen_random_uuid());
begin
  if not public.is_ready() or public.is_suspended() then
    raise exception 'Acceso no permitido';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = actor and role in ('staff', 'official')
  ) then
    raise exception 'Solo staff o cuentas oficiales pueden gestionar clubes y pandillas';
  end if;
  if p_kind not in ('club', 'gang') then
    raise exception 'Tipo inválido';
  end if;
  if length(clean_name) < 2 or length(clean_name) > 60 then
    raise exception 'El nombre debe tener entre 2 y 60 caracteres';
  end if;
  if clean_slug = '' then
    clean_slug := lower(regexp_replace(clean_name, '[^a-z0-9]+', '-', 'g'));
  end if;
  clean_slug := trim(both '-' from left(clean_slug, 40));
  if clean_slug !~ '^[a-z0-9-]{2,40}$' then
    raise exception 'Identificador (slug) inválido';
  end if;
  if length(clean_desc) > 500 then
    raise exception 'La descripción supera los 500 caracteres';
  end if;
  if clean_tag <> '' and clean_tag !~ '^[a-z0-9_]{1,40}$' then
    raise exception 'Hashtag inválido (usa letras, números o guion bajo)';
  end if;
  if length(clean_meet) > 120 then
    raise exception 'El horario o sede supera los 120 caracteres';
  end if;

  if p_id is null then
    insert into public.academy_groups(
      id, slug, name, kind, description, hashtag, meeting_info, leader_profile_id, created_by
    )
    values (
      gid, clean_slug, clean_name, p_kind, clean_desc, clean_tag, clean_meet, p_leader, actor
    );
  else
    update public.academy_groups
    set slug = clean_slug,
        name = clean_name,
        kind = p_kind,
        description = clean_desc,
        hashtag = clean_tag,
        meeting_info = clean_meet,
        leader_profile_id = p_leader
    where id = p_id;
    if not found then
      raise exception 'Grupo no encontrado';
    end if;
  end if;

  if public.is_staff() then
    insert into public.moderation_log(staff_id, action, target_id, details)
    values (
      actor,
      case when p_id is null then 'create_group' else 'update_group' end,
      gid,
      jsonb_build_object('name', clean_name, 'kind', p_kind)
    );
  end if;

  return gid;
end;
$$;

create or replace function public.delete_academy_group(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() or not public.is_ready() then
    raise exception 'Solo staff';
  end if;
  delete from public.academy_groups where id = p_id;
  if not found then
    raise exception 'Grupo no encontrado';
  end if;
  insert into public.moderation_log(staff_id, action, target_id, details)
  values (public.my_profile_id(), 'delete_group', p_id, '{}'::jsonb);
end;
$$;

-- 2. Calendario y Tablón de Eventos IC + RSVP
create table if not exists public.academy_events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 3 and 100),
  description text not null default '' check (length(description) <= 1000),
  location text not null default '' check (length(location) <= 100),
  starts_at timestamptz not null,
  category text not null default 'academia' check (category in ('festival', 'torneo', 'club', 'academia', 'especial')),
  group_id uuid references public.academy_groups(id) on delete set null,
  created_by uuid not null references public.profiles(id),
  is_cancelled boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists academy_events_starts
  on public.academy_events(starts_at asc)
  where not is_cancelled;

create table if not exists public.event_rsvps (
  event_id uuid not null references public.academy_events(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, profile_id)
);

create index if not exists event_rsvps_event_idx
  on public.event_rsvps(event_id, created_at desc);

alter table public.academy_events enable row level security;
alter table public.event_rsvps enable row level security;

revoke all on public.academy_events, public.event_rsvps from public, anon, authenticated;
grant select on public.academy_events to authenticated;
grant select, insert, delete on public.event_rsvps to authenticated;

drop policy if exists academy_events_read on public.academy_events;
create policy academy_events_read on public.academy_events
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

drop policy if exists event_rsvps_read on public.event_rsvps;
create policy event_rsvps_read on public.event_rsvps
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

drop policy if exists event_rsvps_add on public.event_rsvps;
create policy event_rsvps_add on public.event_rsvps
  for insert to authenticated
  with check (
    public.is_ready()
    and not public.is_muted()
    and profile_id = public.my_profile_id()
    and exists (
      select 1 from public.academy_events e
      where e.id = event_id and not e.is_cancelled
    )
  );

drop policy if exists event_rsvps_remove on public.event_rsvps;
create policy event_rsvps_remove on public.event_rsvps
  for delete to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and profile_id = public.my_profile_id()
  );

create or replace function public.create_academy_event(
  p_title text,
  p_description text default '',
  p_location text default '',
  p_starts_at timestamptz default null,
  p_category text default 'academia',
  p_group_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  clean_title text := trim(coalesce(p_title, ''));
  clean_desc text := trim(coalesce(p_description, ''));
  clean_loc text := trim(coalesce(p_location, ''));
  eid uuid := gen_random_uuid();
begin
  if not public.is_ready() then
    raise exception 'Completa el onboarding';
  end if;
  if public.is_muted() then
    raise exception 'Tu cuenta tiene una sanción activa';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = actor and (role in ('staff', 'official') or is_news_editor)
  ) then
    raise exception 'Solo staff, cuentas oficiales o editores autorizados pueden publicar eventos';
  end if;
  if length(clean_title) < 3 or length(clean_title) > 100 then
    raise exception 'El título del evento debe tener entre 3 y 100 caracteres';
  end if;
  if length(clean_desc) > 1000 then
    raise exception 'La descripción supera los 1000 caracteres';
  end if;
  if length(clean_loc) > 100 then
    raise exception 'La ubicación supera los 100 caracteres';
  end if;
  if p_starts_at is null then
    raise exception 'Indica fecha y hora del evento';
  end if;
  if p_category not in ('festival', 'torneo', 'club', 'academia', 'especial') then
    raise exception 'Categoría de evento inválida';
  end if;

  insert into public.academy_events(
    id, title, description, location, starts_at, category, group_id, created_by
  )
  values (
    eid, clean_title, clean_desc, clean_loc, p_starts_at, p_category, p_group_id, actor
  );

  return eid;
end;
$$;

create or replace function public.cancel_academy_event(p_event uuid)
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
  select created_by into owner_id from public.academy_events where id = p_event;
  if owner_id is null then
    raise exception 'Evento no encontrado';
  end if;
  if owner_id <> actor and not public.is_staff() then
    raise exception 'No tienes permisos para cancelar este evento';
  end if;

  update public.academy_events
  set is_cancelled = true
  where id = p_event;

  if public.is_staff() then
    insert into public.moderation_log(staff_id, action, target_id, details)
    values (actor, 'cancel_event', p_event, '{}'::jsonb);
  end if;
end;
$$;

-- 3. Shirogane News 2.0: comentarios IC y reacciones en artículos
create table if not exists public.news_comments (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.news_articles(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (length(trim(content)) between 1 and 800),
  created_at timestamptz not null default now()
);

create index if not exists news_comments_article_created
  on public.news_comments(article_id, created_at asc);

create table if not exists public.news_reactions (
  article_id uuid not null references public.news_articles(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('heart', 'sparkles', 'flame')),
  created_at timestamptz not null default now(),
  primary key (article_id, profile_id)
);

create index if not exists news_reactions_article_idx
  on public.news_reactions(article_id);

alter table public.news_comments enable row level security;
alter table public.news_reactions enable row level security;

revoke all on public.news_comments, public.news_reactions from public, anon, authenticated;
grant select, insert, delete on public.news_comments to authenticated;
grant select, insert, update, delete on public.news_reactions to authenticated;

drop policy if exists news_comments_read on public.news_comments;
create policy news_comments_read on public.news_comments
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

drop policy if exists news_comments_add on public.news_comments;
create policy news_comments_add on public.news_comments
  for insert to authenticated
  with check (
    public.is_ready()
    and not public.is_muted()
    and profile_id = public.my_profile_id()
  );

drop policy if exists news_comments_remove on public.news_comments;
create policy news_comments_remove on public.news_comments
  for delete to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and (profile_id = public.my_profile_id() or public.is_staff())
  );

drop policy if exists news_reactions_read on public.news_reactions;
create policy news_reactions_read on public.news_reactions
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

drop policy if exists news_reactions_add on public.news_reactions;
create policy news_reactions_add on public.news_reactions
  for insert to authenticated
  with check (
    public.is_ready()
    and not public.is_muted()
    and profile_id = public.my_profile_id()
  );

drop policy if exists news_reactions_edit on public.news_reactions;
create policy news_reactions_edit on public.news_reactions
  for update to authenticated
  using (
    public.is_ready()
    and not public.is_muted()
    and profile_id = public.my_profile_id()
  )
  with check (
    public.is_ready()
    and not public.is_muted()
    and profile_id = public.my_profile_id()
  );

drop policy if exists news_reactions_remove on public.news_reactions;
create policy news_reactions_remove on public.news_reactions
  for delete to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and profile_id = public.my_profile_id()
  );

revoke all on function
  public.save_academy_group(uuid, text, text, text, text, text, text, uuid),
  public.delete_academy_group(uuid),
  public.create_academy_event(text, text, text, timestamptz, text, uuid),
  public.cancel_academy_event(uuid)
from public, anon;

grant execute on function
  public.save_academy_group(uuid, text, text, text, text, text, text, uuid),
  public.delete_academy_group(uuid),
  public.create_academy_event(text, text, text, timestamptz, text, uuid),
  public.cancel_academy_event(uuid)
to authenticated;

commit;
