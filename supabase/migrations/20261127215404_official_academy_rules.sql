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
