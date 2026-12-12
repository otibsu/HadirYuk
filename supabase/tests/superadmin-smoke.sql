-- STAGING ONLY. Use two dedicated confirmed test Auth accounts with no existing school/global roles.
-- Change the two emails below. Fixtures are rolled back; if a test fails, execute ROLLBACK.
begin;
do $$declare a uuid; b uuid;begin
 select id into a from auth.users where email='GANTI_SUPERADMIN_TEST_EMAIL' and email_confirmed_at is not null;
 select id into b from auth.users where email='GANTI_ADMIN_TEST_EMAIL' and email_confirmed_at is not null;
 if a is null or b is null or a=b or exists(select 1 from public.hy_users where id in(a,b)) or exists(select 1 from public.hy_members where id in(a,b)) or exists(select 1 from public.hy_superadmins where id in(a,b)) then raise exception 'Gunakan 2 akun dummy terkonfirmasi dan belum memiliki role';end if;
 insert into public.hy_schools(id,name,year) values('hy-global-test-a','Test A','2026/2027'),('hy-global-test-b','Test B','2026/2027');
 insert into public.hy_superadmins(id) values(a);
 insert into public.hy_members values('hy-global-test-a',b,'admin',true);
 insert into public.hy_users values(b,'hy-global-test-a');
 perform set_config('hy.test.super',a::text,true);perform set_config('hy.test.admin',b::text,true);
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('hy.test.admin'),true);
do $$begin
 if (select count(*) from public.hy_schools where id like 'hy-global-test-%')<>1 then raise exception 'FAIL tenant isolation';end if;
 begin perform public.hy_superadmin_action('summary','{}');raise exception 'FAIL global privilege escalation';exception when insufficient_privilege then null;end;
 begin insert into public.hy_superadmins(id) values(auth.uid());raise exception 'FAIL direct self promotion';exception when insufficient_privilege then null;end;
 begin perform public.hy_action('saveClass','{"schoolId":"hy-global-test-b","name":"Denied"}');raise exception 'FAIL cross tenant write';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub',current_setting('hy.test.super'),true);
do $$begin
 if exists(select 1 from public.hy_users where id=auth.uid()) then raise exception 'FAIL super has school mapping';end if;
 if (select count(*) from public.hy_schools where id like 'hy-global-test-%')<>2 then raise exception 'FAIL global visibility';end if;
 perform public.hy_superadmin_action('summary','{}');
 perform public.hy_action('saveClass','{"schoolId":"hy-global-test-b","name":"Allowed"}');
 if not exists(select 1 from public.hy_classes where school_id='hy-global-test-b' and name='Allowed') then raise exception 'FAIL global write';end if;
 perform public.hy_superadmin_action('createSchool','{"schoolId":"hy-global-test-c","name":"Test C","year":"2026/2027"}');
 if not exists(select 1 from public.hy_schools where id='hy-global-test-c') then raise exception 'FAIL create school';end if;
 if hy_private.member('hy-global-test-b',array['admin','operator']) then raise exception 'FAIL global scanner permission';end if;
end$$;
reset role;
update public.hy_superadmins set active=false where id=current_setting('hy.test.super')::uuid;
set local role authenticated;
do $$begin
 begin perform public.hy_superadmin_action('summary','{}');raise exception 'FAIL revoked global role';exception when insufficient_privilege then null;end;
 if exists(select 1 from public.hy_schools where id like 'hy-global-test-%') then raise exception 'FAIL revoked global read';end if;
 raise notice 'PASS global admin and tenant isolation';
end$$;
rollback;
