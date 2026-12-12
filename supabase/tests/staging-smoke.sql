-- Run ONLY in staging as postgres. Create two Auth users beforehand, edit email addresses.
-- Transaction rolls back fixtures on success; on error issue ROLLBACK.
begin;
do $$declare a uuid; b uuid;begin
 select id into a from auth.users where email='GANTI_ADMIN_TEST_EMAIL';select id into b from auth.users where email='GANTI_OPERATOR_TEST_EMAIL';if a is null or b is null or a=b then raise exception 'Buat dua akun Auth testing dan isi email';end if;
 insert into public.hy_schools(id,name,year) values('hy-test-a','Test A','2026/2027'),('hy-test-b','Test B','2026/2027');
 insert into public.hy_members values('hy-test-a',a,'admin',true),('hy-test-b',b,'operator',true);
 perform set_config('request.jwt.claim.sub',a::text,true);
end$$;
set local role authenticated;
do $$declare r jsonb; q text; pid text; scan jsonb; begin
 if (select count(*) from public.hy_schools where id like 'hy-test-%')<>1 then raise exception 'FAIL tenant isolation';end if;
 begin perform public.hy_action('saveClass','{"schoolId":"hy-test-b","name":"X"}');raise exception 'FAIL cross school write';exception when insufficient_privilege then null;end;
 begin insert into public.hy_people(school_id,kind,code,name,qr) values('hy-test-a','student','DIRECT','Direct','HY1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');raise exception 'FAIL direct write';exception when insufficient_privilege then null;end;
 r:=public.hy_action('savePerson','{"schoolId":"hy-test-a","person":{"kind":"student","code":"0001","name":"Dummy"}}');pid:=r->>'personId';select qr into q from public.hy_people where school_id='hy-test-a' and id=pid;
 perform public.hy_action('savePerson','{"schoolId":"hy-test-a","person":{"kind":"student","code":"0001","name":"Dummy changed"}}');if (select qr from public.hy_people where school_id='hy-test-a' and id=pid)<>q then raise exception 'FAIL QR changed';end if;
 perform public.hy_action('saveDevice',jsonb_build_object('schoolId','hy-test-a','deviceId','test-01','operatorUid',auth.uid(),'name','Test','active',true));
 scan:=jsonb_build_object('schoolId','hy-test-a','deviceId','test-01','token',q,'mode','in','eventId','test-e1');r:=public.hy_action('scanAttendance',scan);if (r->>'duplicate')::boolean then raise exception 'FAIL first scan';end if;
 r:=public.hy_action('scanAttendance',scan||'{"eventId":"test-e2"}');if not (r->>'duplicate')::boolean then raise exception 'FAIL duplicate scan';end if;
 r:=public.hy_action('scanAttendance',scan||'{"eventId":"test-e3","mode":"out"}');if (r->>'duplicate')::boolean then raise exception 'FAIL out';end if;
 if (select count(*) from public.hy_attendance where school_id='hy-test-a')<>1 then raise exception 'FAIL unique record';end if;
 if not exists(select 1 from public.hy_daily where school_id='hy-test-a' and "studentIn"=1 and "studentOut"=1) then raise exception 'FAIL summary';end if;
 raise notice 'PASS staged smoke: tenant, direct writes, stable QR, duplicate, out, summary';
end$$;
rollback;
