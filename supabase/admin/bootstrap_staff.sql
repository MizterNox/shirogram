-- Ejecuta como administrador en SQL Editor, después de que la persona haya creado su personaje.
-- Cambia SOLO el username; no uses este script desde el navegador.
begin;
do $$ declare target uuid;begin
 select id into target from public.profiles where username='REEMPLAZAR_USERNAME';
 if target is null then raise exception 'No existe ese personaje. Revisa el username.';end if;
 if exists(select 1 from public.profiles where role='staff') then raise exception 'Ya existe staff. Revisa manualmente antes de añadir más.';end if;
 update public.profiles set role='staff' where id=target;
 insert into public.moderation_log(staff_id,action,target_id,details) values(target,'bootstrap_staff',target,'{"source":"SQL Editor administrator"}');
end $$;
commit;
