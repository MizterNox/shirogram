-- Prueba transaccional: todos los usuarios y datos desaparecen con ROLLBACK.
begin;
create temporary table test_context(u1 uuid default gen_random_uuid(),u2 uuid default gen_random_uuid(),p1 uuid,p2 uuid,media uuid,post uuid);
insert into test_context default values;
insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) select u1,'shirogram-test-'||u1||'@example.invalid','{}'::jsonb,'{}'::jsonb from test_context union all select u2,'shirogram-test-'||u2||'@example.invalid','{}'::jsonb,'{}'::jsonb from test_context;
update test_context set p1=(select profile_id from private.profile_accounts where user_id=u1),p2=(select profile_id from private.profile_accounts where user_id=u2);
grant select on test_context to authenticated;
select set_config('request.jwt.claim.sub',(select u1::text from test_context),true);
set local role authenticated;
select public.complete_onboarding('test_'||substr(replace(public.my_profile_id()::text,'-',''),1,16),'Prueba transaccional',17,'2-B',true);
do $$ begin
 begin update public.profiles set role='staff' where id=public.my_profile_id();raise exception 'FAIL: elevación de privilegios permitida';exception when insufficient_privilege then null;end;
 begin update public.profiles set is_verified=true where id=public.my_profile_id();raise exception 'FAIL: verificación permitida';exception when insufficient_privilege then null;end;
 begin perform * from private.post_authors;raise exception 'FAIL: autoría expuesta';exception when insufficient_privilege then null;end;
 if public.is_staff() then raise exception 'FAIL: estudiante reconocido como staff';end if;
end $$;
reset role;
update test_context set media=(public.media_reserve(p1,128,'image/jpeg')->>'id')::uuid;
select public.media_ready(media,p1,'images/test-'||media||'.jpg','https://example.invalid/test.jpg') from test_context;
set local role authenticated;
select public.create_post(media,'Prueba anónima','Biblioteca','Anonymous thoughts',true) from test_context;
reset role;
update test_context set post=(select post_id from private.post_authors where media_id=media);
select set_config('request.jwt.claim.sub',(select u2::text from test_context),true);
set local role authenticated;
select public.complete_onboarding('test_'||substr(replace(public.my_profile_id()::text,'-',''),1,16),'Otro personaje',18,'3-A',true);
do $$ begin
 if exists(select 1 from public.posts where id=(select post from test_context) and profile_id is not null) then raise exception 'FAIL: confesión expone autor';end if;
 begin perform public.staff_author((select post from test_context));raise exception 'FAIL: RPC revela autor';exception when raise_exception then if sqlerrm<>'Solo staff' then raise;end if;end;
 if (select count(*) from public.posts where id=(select post from test_context))<>1 then raise exception 'FAIL: feed no accesible';end if;
end $$;
insert into public.post_likes(post_id,profile_id) select post,p2 from test_context;
do $$ begin
 begin insert into public.post_likes(post_id,profile_id) select post,p2 from test_context;raise exception 'FAIL: like duplicado';exception when unique_violation then null;end;
 begin insert into public.post_likes(post_id,profile_id) select post,p1 from test_context;raise exception 'FAIL: suplantación de like';exception when insufficient_privilege then null;end;
end $$;
reset role;
update public.profiles set role='staff' where id=(select p2 from test_context);
set local role authenticated;
do $$ begin if public.staff_author((select post from test_context))<>(select p1 from test_context) then raise exception 'FAIL: staff sin autor correcto';end if;end $$;
select public.moderate('delete_post',post,false) from test_context;
do $$ begin if exists(select 1 from public.posts where id=(select post from test_context)) then raise exception 'FAIL: moderación no borra';end if;end $$;
reset role;
select 'PASS: trigger, onboarding, grants, RLS, anonimato, likes y moderación en Supabase' as validation;
rollback;
