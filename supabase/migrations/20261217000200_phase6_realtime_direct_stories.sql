-- Fase 6: Tiempo Real (Direct enriquecido con fotos R2 y borrado propio, vistas previas, badges de no leídos).
begin;

-- 1. Metadatos de lectura y vista previa en conversaciones
alter table public.conversations
  add column if not exists last_message_preview text not null default '',
  add column if not exists last_sender_id uuid references public.profiles(id) on delete set null,
  add column if not exists a_last_read_at timestamptz not null default now(),
  add column if not exists b_last_read_at timestamptz not null default now();

-- 2. Soporte opcional de fotografía R2 en direct_messages
alter table public.direct_messages
  add column if not exists image_url text;

do $$
declare
  c_name text;
begin
  for c_name in
    select conname
    from pg_constraint
    where conrelid = 'public.direct_messages'::regclass
      and contype = 'c'
  loop
    execute format('alter table public.direct_messages drop constraint %I', c_name);
  end loop;
end $$;

alter table public.direct_messages
  add constraint direct_messages_content_or_image_check
  check (
    length(content) <= 1000
    and (length(trim(content)) >= 1 or image_url is not null)
  );

create table if not exists private.direct_media (
  message_id uuid primary key references public.direct_messages(id) on delete cascade,
  media_id uuid not null unique references private.media(id)
);

alter table private.direct_media enable row level security;
revoke all on private.direct_media from public, anon, authenticated;

-- 3. Actualizar trigger de conversación con vista previa y lectura del emisor
create or replace function private.touch_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  preview_text text;
begin
  preview_text := case
    when length(trim(coalesce(new.content, ''))) > 0 then left(trim(new.content), 90)
    when new.image_url is not null then 'Fotografía compartida'
    else ''
  end;

  update public.conversations
  set last_message_at = new.created_at,
      last_message_preview = preview_text,
      last_sender_id = new.sender_id,
      a_last_read_at = case when participant_a = new.sender_id then new.created_at else a_last_read_at end,
      b_last_read_at = case when participant_b = new.sender_id then new.created_at else b_last_read_at end
  where id = new.conversation_id;

  return new;
end;
$$;

-- Backfill de vista previa para conversaciones existentes
update public.conversations c
set last_message_preview = coalesce(latest.preview, ''),
    last_sender_id = latest.sender_id
from (
  select distinct on (dm.conversation_id)
    dm.conversation_id,
    dm.sender_id,
    case
      when length(trim(coalesce(dm.content, ''))) > 0 then left(trim(dm.content), 90)
      when dm.image_url is not null then 'Fotografía compartida'
      else ''
    end as preview
  from public.direct_messages dm
  order by dm.conversation_id, dm.created_at desc
) latest
where c.id = latest.conversation_id;

-- 4. RPC segura para enviar mensaje (texto y/o imagen R2 verificada)
create or replace function public.send_direct_message(
  p_conversation uuid,
  p_content text default '',
  p_media uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  clean_content text := trim(coalesce(p_content, ''));
  m private.media;
  mid uuid := gen_random_uuid();
begin
  if not public.is_ready() then
    raise exception 'Completa el onboarding';
  end if;
  if public.is_muted() then
    raise exception 'Tu cuenta tiene una sanción activa que impide enviar mensajes';
  end if;
  if length(clean_content) > 1000 then
    raise exception 'El mensaje supera los 1000 caracteres';
  end if;
  if length(clean_content) = 0 and p_media is null then
    raise exception 'Escribe un mensaje o adjunta una imagen';
  end if;

  if not exists (
    select 1
    from public.conversations c
    where c.id = p_conversation
      and (c.participant_a = actor or c.participant_b = actor)
  ) then
    raise exception 'No perteneces a esta conversación';
  end if;

  if p_media is not null then
    select * into m
    from private.media
    where id = p_media
      and profile_id = actor
      and status = 'ready'
    for update;

    if m.id is null then
      raise exception 'Imagen no autorizada o no verificada';
    end if;

    insert into public.direct_messages(id, conversation_id, sender_id, content, image_url)
    values (mid, p_conversation, actor, clean_content, m.image_url);

    insert into private.direct_media(message_id, media_id)
    values (mid, m.id);

    update private.media
    set status = 'attached'
    where id = m.id;
  else
    insert into public.direct_messages(id, conversation_id, sender_id, content, image_url)
    values (mid, p_conversation, actor, clean_content, null);
  end if;

  return mid;
end;
$$;

-- 5. RPC para eliminar un mensaje propio (y encolar limpieza R2 si tenía foto)
create or replace function public.delete_own_direct_message(p_message uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  v_conv uuid;
  v_media uuid;
  v_prev_text text;
  v_prev_sender uuid;
begin
  if not public.is_ready() or public.is_suspended() then
    raise exception 'Acceso no permitido';
  end if;

  select dm.conversation_id into v_conv
  from public.direct_messages dm
  where dm.id = p_message
    and dm.sender_id = actor
  for update;

  if v_conv is null then
    raise exception 'Solo puedes eliminar tus propios mensajes';
  end if;

  select media_id into v_media
  from private.direct_media
  where message_id = p_message;

  if v_media is not null then
    update private.media
    set status = 'deleting'
    where id = v_media;
  end if;

  delete from public.direct_messages
  where id = p_message;

  select
    case
      when length(trim(coalesce(dm.content, ''))) > 0 then left(trim(dm.content), 90)
      when dm.image_url is not null then 'Fotografía compartida'
      else ''
    end,
    dm.sender_id
  into v_prev_text, v_prev_sender
  from public.direct_messages dm
  where dm.conversation_id = v_conv
  order by dm.created_at desc
  limit 1;

  update public.conversations
  set last_message_preview = coalesce(v_prev_text, ''),
      last_sender_id = v_prev_sender
  where id = v_conv;
end;
$$;

-- 6. Marcar conversación como leída
create or replace function public.mark_conversation_read(p_conversation uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
begin
  if not public.is_ready() or public.is_suspended() then
    return;
  end if;

  update public.conversations
  set a_last_read_at = case when participant_a = actor then now() else a_last_read_at end,
      b_last_read_at = case when participant_b = actor then now() else b_last_read_at end
  where id = p_conversation
    and (participant_a = actor or participant_b = actor);
end;
$$;

-- 7. Estado de lectura de Actividad + contadores en vivo
create table if not exists public.activity_reads (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now()
);

alter table public.activity_reads enable row level security;
revoke all on public.activity_reads from public, anon, authenticated;
grant select on public.activity_reads to authenticated;

drop policy if exists activity_reads_own on public.activity_reads;
create policy activity_reads_own on public.activity_reads
  for select to authenticated
  using (
    public.is_ready()
    and not public.is_suspended()
    and profile_id = public.my_profile_id()
  );

create or replace function public.mark_activity_read()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
begin
  if not public.is_ready() or public.is_suspended() then
    return;
  end if;

  insert into public.activity_reads(profile_id, last_read_at)
  values (actor, now())
  on conflict (profile_id) do update
    set last_read_at = now();
end;
$$;

create or replace function public.get_unread_counts()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor uuid := public.my_profile_id();
  since_act timestamptz;
  dm_unread int := 0;
  act_unread int := 0;
begin
  if not public.is_ready() or public.is_suspended() then
    return jsonb_build_object('direct', 0, 'activity', 0);
  end if;

  select least(count(*)::int, 99) into dm_unread
  from public.direct_messages dm
  join public.conversations c on c.id = dm.conversation_id
  where (c.participant_a = actor or c.participant_b = actor)
    and dm.sender_id <> actor
    and dm.created_at > case
      when c.participant_a = actor then c.a_last_read_at
      else c.b_last_read_at
    end;

  select coalesce(
    (select ar.last_read_at from public.activity_reads ar where ar.profile_id = actor),
    (select p.created_at from public.profiles p where p.id = actor),
    now()
  ) into since_act;

  select least(
    (
      select count(*)::int
      from public.post_likes l
      join public.posts p on p.id = l.post_id
      where p.profile_id = actor
        and l.profile_id <> actor
        and l.created_at > since_act
    ) + (
      select count(*)::int
      from public.post_comments cm
      join public.posts p on p.id = cm.post_id
      where p.profile_id = actor
        and cm.profile_id <> actor
        and cm.created_at > since_act
    ) + (
      select count(*)::int
      from public.follows f
      where f.following_id = actor
        and f.created_at > since_act
    ) + (
      select count(*)::int
      from public.mentions m
      where m.mentioned_profile_id = actor
        and m.created_at > since_act
    ),
    99
  ) into act_unread;

  return jsonb_build_object('direct', dm_unread, 'activity', act_unread);
end;
$$;

revoke all on function
  public.send_direct_message(uuid, text, uuid),
  public.delete_own_direct_message(uuid),
  public.mark_conversation_read(uuid),
  public.mark_activity_read(),
  public.get_unread_counts()
from public, anon;

grant execute on function
  public.send_direct_message(uuid, text, uuid),
  public.delete_own_direct_message(uuid),
  public.mark_conversation_read(uuid),
  public.mark_activity_read(),
  public.get_unread_counts()
to authenticated;

commit;
