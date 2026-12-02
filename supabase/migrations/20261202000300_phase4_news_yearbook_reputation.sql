-- SHIROGRAM · Fase 4: Shirogane News, Anuario Digital, Concursos Fotográficos e Insignias IC.

-- 1. Rol delegado de editor estudiantil para Shirogane News (protegido por grants por columna en profiles)
alter table public.profiles
  add column if not exists is_news_editor boolean not null default false;

create or replace function public.is_news_editor(p_profile uuid default public.my_profile_id())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists(
    select 1
    from public.profiles p
    where p.id = p_profile
      and (p.role in ('staff', 'official') or p.is_news_editor)
  );
$$;

create or replace function public.set_news_editor(p_profile uuid, p_value boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() or not public.is_ready() then raise exception 'Solo staff'; end if;
  update public.profiles set is_news_editor = coalesce(p_value, false) where id = p_profile;
  if not found then raise exception 'Personaje no encontrado'; end if;
  insert into public.moderation_log(staff_id, action, target_id, details)
  values (public.my_profile_id(), 'set_news_editor', p_profile, jsonb_build_object('value', coalesce(p_value, false)));
end;
$$;

-- 2. Shirogane News (periódico escolar IC)
create table if not exists public.news_articles (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 4 and 120),
  summary text not null default '' check (length(summary) <= 280),
  body text not null check (length(trim(body)) between 20 and 8000),
  section text not null check (section in ('portada', 'academia', 'rumores', 'clubes', 'cultura')),
  cover_image_url text,
  is_featured boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists news_articles_active_idx
  on public.news_articles(is_archived, is_featured desc, created_at desc);
create index if not exists news_articles_section_idx
  on public.news_articles(section, created_at desc)
  where not is_archived;

create table if not exists private.news_media (
  article_id uuid primary key references public.news_articles(id) on delete cascade,
  media_id uuid not null unique references private.media(id)
);

alter table public.news_articles enable row level security;
alter table private.news_media enable row level security;
revoke all on public.news_articles from public, anon, authenticated;
revoke all on private.news_media from public, anon, authenticated;
grant select on public.news_articles to authenticated;

create policy news_articles_read on public.news_articles
  for select to authenticated
  using (public.is_ready() and not public.is_suspended() and not is_archived);

create or replace function public.publish_news(
  p_title text,
  p_summary text,
  p_body text,
  p_section text,
  p_media uuid default null,
  p_featured boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  aid uuid := gen_random_uuid();
  m private.media;
  cover_url text := null;
begin
  if not public.is_ready() then raise exception 'Completa el onboarding'; end if;
  if public.is_muted() then raise exception 'Tu cuenta tiene una sanción activa'; end if;
  if not public.is_news_editor(actor) then raise exception 'Solo editores de Shirogane News o staff'; end if;
  if p_section not in ('portada', 'academia', 'rumores', 'clubes', 'cultura') then
    raise exception 'Sección inválida';
  end if;
  if p_title is null or length(trim(p_title)) < 4 or length(trim(p_title)) > 120 then
    raise exception 'El titular debe tener entre 4 y 120 caracteres';
  end if;
  if p_body is null or length(trim(p_body)) < 20 or length(trim(p_body)) > 8000 then
    raise exception 'El contenido debe tener entre 20 y 8000 caracteres';
  end if;

  if p_media is not null then
    select * into m from private.media where id = p_media and profile_id = actor and status = 'ready' for update;
    if m.id is null then raise exception 'Imagen no autorizada o no verificada'; end if;
    cover_url := m.image_url;
  end if;

  if coalesce(p_featured, false) then
    perform pg_advisory_xact_lock(17042026);
    update public.news_articles set is_featured = false where is_featured;
  end if;

  insert into public.news_articles(id, author_id, title, summary, body, section, cover_image_url, is_featured)
  values (aid, actor, trim(p_title), left(trim(coalesce(p_summary, '')), 280), trim(p_body), p_section, cover_url, coalesce(p_featured, false));

  if m.id is not null then
    insert into private.news_media(article_id, media_id) values (aid, m.id);
    update private.media set status = 'attached' where id = m.id;
  end if;

  return aid;
end;
$$;

create or replace function public.archive_news(p_article uuid)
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
  select author_id into owner_id from public.news_articles where id = p_article and not is_archived;
  if owner_id is null then raise exception 'Artículo no encontrado'; end if;
  if owner_id <> actor and not public.is_staff() then raise exception 'No puedes archivar este artículo'; end if;

  update public.news_articles set is_archived = true, is_featured = false where id = p_article;
  update private.media set status = 'deleting' where id = (select media_id from private.news_media where article_id = p_article);

  if owner_id <> actor then
    insert into public.moderation_log(staff_id, action, target_id, details)
    values (actor, 'archive_news', p_article, jsonb_build_object('author_id', owner_id));
  end if;
end;
$$;

-- 3. Anuario Digital (galerías por ciclo escolar)
create table if not exists public.yearbook_entries (
  id uuid primary key default gen_random_uuid(),
  cycle text not null check (length(trim(cycle)) between 4 and 40),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  image_url text not null,
  title text not null check (length(trim(title)) between 2 and 80),
  quote text not null default '' check (length(quote) <= 220),
  is_archived boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists yearbook_cycle_idx
  on public.yearbook_entries(cycle, created_at desc)
  where not is_archived;

create table if not exists private.yearbook_media (
  entry_id uuid primary key references public.yearbook_entries(id) on delete cascade,
  media_id uuid not null unique references private.media(id)
);

alter table public.yearbook_entries enable row level security;
alter table private.yearbook_media enable row level security;
revoke all on public.yearbook_entries from public, anon, authenticated;
revoke all on private.yearbook_media from public, anon, authenticated;
grant select on public.yearbook_entries to authenticated;

create policy yearbook_read on public.yearbook_entries
  for select to authenticated
  using (public.is_ready() and not public.is_suspended() and not is_archived);

create or replace function public.add_yearbook_entry(
  p_cycle text,
  p_media uuid,
  p_title text,
  p_quote text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  m private.media;
  eid uuid := gen_random_uuid();
begin
  if not public.is_ready() then raise exception 'Completa el onboarding'; end if;
  if public.is_muted() then raise exception 'Tu cuenta tiene una sanción activa'; end if;
  if p_cycle is null or length(trim(p_cycle)) < 4 or length(trim(p_cycle)) > 40 then
    raise exception 'Ciclo escolar inválido';
  end if;
  if p_title is null or length(trim(p_title)) < 2 or length(trim(p_title)) > 80 then
    raise exception 'Título de entre 2 y 80 caracteres';
  end if;
  if (select count(*) from public.yearbook_entries where profile_id = actor and cycle = trim(p_cycle) and not is_archived) >= 12 then
    raise exception 'Límite de 12 recuerdos por ciclo alcanzado';
  end if;

  select * into m from private.media where id = p_media and profile_id = actor and status = 'ready' for update;
  if m.id is null then raise exception 'Imagen no autorizada o no verificada'; end if;

  insert into public.yearbook_entries(id, cycle, profile_id, image_url, title, quote)
  values (eid, trim(p_cycle), actor, m.image_url, trim(p_title), left(trim(coalesce(p_quote, '')), 220));
  insert into private.yearbook_media(entry_id, media_id) values (eid, m.id);
  update private.media set status = 'attached' where id = m.id;
  return eid;
end;
$$;

create or replace function public.archive_yearbook_entry(p_entry uuid)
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
  select profile_id into owner_id from public.yearbook_entries where id = p_entry and not is_archived;
  if owner_id is null then raise exception 'Recuerdo no encontrado'; end if;
  if owner_id <> actor and not public.is_staff() then raise exception 'No puedes retirar este recuerdo'; end if;

  update public.yearbook_entries set is_archived = true where id = p_entry;
  update private.media set status = 'deleting' where id = (select media_id from private.yearbook_media where entry_id = p_entry);

  if owner_id <> actor then
    insert into public.moderation_log(staff_id, action, target_id, details)
    values (actor, 'archive_yearbook', p_entry, jsonb_build_object('owner_id', owner_id));
  end if;
end;
$$;

-- 4. Concursos Fotográficos y Votación IC
create table if not exists public.photo_contests (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 4 and 100),
  theme text not null check (length(trim(theme)) between 4 and 240),
  cycle text not null check (length(trim(cycle)) between 4 and 40),
  status text not null default 'open' check (status in ('open', 'closed')),
  winner_entry_id uuid,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists photo_contests_recent_idx on public.photo_contests(created_at desc);

create table if not exists public.contest_entries (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.photo_contests(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  image_url text not null,
  caption text not null default '' check (length(caption) <= 200),
  created_at timestamptz not null default now(),
  unique (contest_id, profile_id)
);

create index if not exists contest_entries_contest_idx on public.contest_entries(contest_id, created_at desc);

create table if not exists private.contest_media (
  entry_id uuid primary key references public.contest_entries(id) on delete cascade,
  media_id uuid not null unique references private.media(id)
);

create table if not exists public.contest_votes (
  contest_id uuid not null references public.photo_contests(id) on delete cascade,
  entry_id uuid not null references public.contest_entries(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (contest_id, profile_id)
);

create index if not exists contest_votes_entry_idx on public.contest_votes(entry_id);

alter table public.photo_contests enable row level security;
alter table public.contest_entries enable row level security;
alter table private.contest_media enable row level security;
alter table public.contest_votes enable row level security;

revoke all on public.photo_contests, public.contest_entries, public.contest_votes from public, anon, authenticated;
revoke all on private.contest_media from public, anon, authenticated;
grant select on public.photo_contests, public.contest_entries, public.contest_votes to authenticated;

create policy contests_read on public.photo_contests
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

create policy contest_entries_read on public.contest_entries
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

create policy contest_votes_read on public.contest_votes
  for select to authenticated
  using (public.is_ready() and not public.is_suspended());

-- 5. Insignias de Reconocimiento por Participación IC
create table if not exists public.profile_badges (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  code text not null check (code ~ '^[a-z0-9_]{2,32}$'),
  label text not null check (length(trim(label)) between 2 and 48),
  icon text not null default 'award' check (icon in ('award', 'camera', 'newspaper', 'sparkles', 'heart', 'crown')),
  awarded_by uuid references public.profiles(id),
  note text not null default '' check (length(note) <= 160),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists profile_badges_active_unique
  on public.profile_badges(profile_id, code)
  where revoked_at is null;
create index if not exists profile_badges_profile_idx
  on public.profile_badges(profile_id, created_at desc)
  where revoked_at is null;

alter table public.profile_badges enable row level security;
revoke all on public.profile_badges from public, anon, authenticated;
grant select on public.profile_badges to authenticated;

create policy profile_badges_read on public.profile_badges
  for select to authenticated
  using (public.is_ready() and not public.is_suspended() and revoked_at is null);

create or replace function public.award_badge(
  p_profile uuid,
  p_code text,
  p_label text,
  p_icon text default 'award',
  p_note text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  bid uuid := gen_random_uuid();
  clean_code text := lower(trim(coalesce(p_code, '')));
begin
  if not public.is_staff() or not public.is_ready() then raise exception 'Solo staff'; end if;
  if not exists (select 1 from public.profiles where id = p_profile) then raise exception 'Personaje no encontrado'; end if;
  if clean_code !~ '^[a-z0-9_]{2,32}$' then raise exception 'Código de insignia inválido'; end if;
  if p_label is null or length(trim(p_label)) < 2 or length(trim(p_label)) > 48 then
    raise exception 'Nombre de insignia inválido';
  end if;
  if p_icon not in ('award', 'camera', 'newspaper', 'sparkles', 'heart', 'crown') then
    raise exception 'Icono de insignia inválido';
  end if;

  insert into public.profile_badges(id, profile_id, code, label, icon, awarded_by, note)
  values (bid, p_profile, clean_code, trim(p_label), p_icon, public.my_profile_id(), left(trim(coalesce(p_note, '')), 160))
  on conflict (profile_id, code) where revoked_at is null
  do update set label = excluded.label, icon = excluded.icon, note = excluded.note
  returning id into bid;

  insert into public.moderation_log(staff_id, action, target_id, details)
  values (public.my_profile_id(), 'award_badge', p_profile, jsonb_build_object('code', clean_code, 'label', trim(p_label)));
  return bid;
end;
$$;

create or replace function public.revoke_badge(p_badge uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_profile uuid;
begin
  if not public.is_staff() or not public.is_ready() then raise exception 'Solo staff'; end if;
  update public.profile_badges set revoked_at = now()
  where id = p_badge and revoked_at is null
  returning profile_id into target_profile;
  if target_profile is null then raise exception 'Insignia no encontrada o ya revocada'; end if;
  insert into public.moderation_log(staff_id, action, target_id, details)
  values (public.my_profile_id(), 'revoke_badge', target_profile, jsonb_build_object('badge_id', p_badge));
end;
$$;

-- RPCs de Concursos Fotográficos
create or replace function public.create_photo_contest(p_title text, p_theme text, p_cycle text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := gen_random_uuid();
begin
  if not public.is_staff() or not public.is_ready() then raise exception 'Solo staff'; end if;
  insert into public.photo_contests(id, title, theme, cycle, created_by)
  values (cid, trim(p_title), trim(p_theme), trim(p_cycle), public.my_profile_id());
  insert into public.moderation_log(staff_id, action, target_id, details)
  values (public.my_profile_id(), 'create_contest', cid, jsonb_build_object('title', trim(p_title)));
  return cid;
end;
$$;

create or replace function public.submit_contest_entry(p_contest uuid, p_media uuid, p_caption text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  m private.media;
  eid uuid := gen_random_uuid();
begin
  if not public.is_ready() then raise exception 'Completa el onboarding'; end if;
  if public.is_muted() then raise exception 'Tu cuenta tiene una sanción activa'; end if;
  if not exists (select 1 from public.photo_contests where id = p_contest and status = 'open') then
    raise exception 'El concurso no está abierto';
  end if;
  if exists (select 1 from public.contest_entries where contest_id = p_contest and profile_id = actor) then
    raise exception 'Ya participaste en este concurso';
  end if;
  select * into m from private.media where id = p_media and profile_id = actor and status = 'ready' for update;
  if m.id is null then raise exception 'Imagen no autorizada o no verificada'; end if;

  insert into public.contest_entries(id, contest_id, profile_id, image_url, caption)
  values (eid, p_contest, actor, m.image_url, left(trim(coalesce(p_caption, '')), 200));
  insert into private.contest_media(entry_id, media_id) values (eid, m.id);
  update private.media set status = 'attached' where id = m.id;
  return eid;
end;
$$;

create or replace function public.vote_contest_entry(p_entry uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  c_id uuid;
  owner_id uuid;
begin
  if not public.is_ready() then raise exception 'Completa el onboarding'; end if;
  if public.is_muted() then raise exception 'Tu cuenta tiene una sanción activa'; end if;
  select e.contest_id, e.profile_id into c_id, owner_id
  from public.contest_entries e
  join public.photo_contests c on c.id = e.contest_id
  where e.id = p_entry and c.status = 'open';
  if c_id is null then raise exception 'Participación no disponible o concurso cerrado'; end if;
  if owner_id = actor then raise exception 'No puedes votar por tu propia fotografía'; end if;

  insert into public.contest_votes(contest_id, entry_id, profile_id)
  values (c_id, p_entry, actor)
  on conflict (contest_id, profile_id) do update
    set entry_id = excluded.entry_id, created_at = now();
end;
$$;

create or replace function public.close_photo_contest(p_contest uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  win_entry uuid;
  win_profile uuid;
  c_title text;
begin
  if not public.is_staff() or not public.is_ready() then raise exception 'Solo staff'; end if;
  select title into c_title from public.photo_contests where id = p_contest and status = 'open' for update;
  if c_title is null then raise exception 'Concurso no encontrado o ya cerrado'; end if;

  select e.id, e.profile_id into win_entry, win_profile
  from public.contest_entries e
  left join public.contest_votes v on v.entry_id = e.id
  where e.contest_id = p_contest
  group by e.id, e.profile_id, e.created_at
  order by count(v.profile_id) desc, e.created_at asc
  limit 1;

  update public.photo_contests
    set status = 'closed', winner_entry_id = win_entry
    where id = p_contest;

  if win_profile is not null then
    insert into public.profile_badges(profile_id, code, label, icon, awarded_by, note)
    values (
      win_profile,
      'contest_' || substr(replace(p_contest::text, '-', ''), 1, 12),
      'Ganador Fotográfico',
      'camera',
      public.my_profile_id(),
      left(c_title, 160)
    )
    on conflict (profile_id, code) where revoked_at is null do nothing;
  end if;

  insert into public.moderation_log(staff_id, action, target_id, details)
  values (public.my_profile_id(), 'close_contest', p_contest, jsonb_build_object('winner_entry', win_entry, 'winner_profile', win_profile));
  return win_entry;
end;
$$;

-- Permisos explícitos de ejecución
revoke all on function
  public.is_news_editor(uuid),
  public.set_news_editor(uuid, boolean),
  public.publish_news(text, text, text, text, uuid, boolean),
  public.archive_news(uuid),
  public.add_yearbook_entry(text, uuid, text, text),
  public.archive_yearbook_entry(uuid),
  public.award_badge(uuid, text, text, text, text),
  public.revoke_badge(uuid),
  public.create_photo_contest(text, text, text),
  public.submit_contest_entry(uuid, uuid, text),
  public.vote_contest_entry(uuid),
  public.close_photo_contest(uuid)
from public, anon;

grant execute on function
  public.is_news_editor(uuid),
  public.set_news_editor(uuid, boolean),
  public.publish_news(text, text, text, text, uuid, boolean),
  public.archive_news(uuid),
  public.add_yearbook_entry(text, uuid, text, text),
  public.archive_yearbook_entry(uuid),
  public.award_badge(uuid, text, text, text, text),
  public.revoke_badge(uuid),
  public.create_photo_contest(text, text, text),
  public.submit_contest_entry(uuid, uuid, text),
  public.vote_contest_entry(uuid),
  public.close_photo_contest(uuid)
to authenticated;
