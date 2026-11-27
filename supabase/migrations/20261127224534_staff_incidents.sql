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
