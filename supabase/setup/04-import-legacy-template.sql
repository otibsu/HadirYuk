-- OPTIONAL. For an empty target school only. SQL editor, trusted administrator, staging first.
-- Replace the JSON in $bundle$...$bundle$ with normalized output from scripts/prepare-legacy.mjs.
begin;
do $$declare target_school text:='sekolah-001'; bundle jsonb:=$bundle${"people":[],"attendance":[],"classes":[],"portraits":[]}$bundle$::jsonb; r jsonb; q text; pid text; a_count int;begin
 perform 1 from public.hy_schools where id=target_school for update;if not found then raise exception 'Sekolah tujuan belum ada';end if;
 if exists(select 1 from public.hy_people where school_id=target_school) or exists(select 1 from public.hy_attendance where school_id=target_school) then raise exception 'Sekolah tujuan harus kosong';end if;
 if jsonb_array_length(bundle->'people')=0 then raise exception 'Tidak ada profil untuk diimpor';end if;
 for r in select value from jsonb_array_elements(bundle->'classes') loop insert into public.hy_classes(school_id,id,name) values(target_school,r->>'id',r->>'name') on conflict do nothing;end loop;
 for r in select value from jsonb_array_elements(bundle->'people') loop
  pid:=r->>'id';q:=r->>'qr';insert into public.hy_people(school_id,id,kind,code,name,"className",guardian,phone,qr,active,"cardActive",consent) values(target_school,pid,r->>'kind',r->>'code',r->>'name',coalesce(r->>'className',''),coalesce(r->>'guardian',''),coalesce(r->>'phone',''),q,coalesce((r->>'active')::boolean,false),coalesce((r->>'cardActive')::boolean,false),false);
  insert into public.hy_credentials values(target_school,hy_private.digest(q),pid,coalesce((r->>'cardActive')::boolean,false));
 end loop;
 for r in select value from jsonb_array_elements(bundle->'attendance') loop
  insert into public.hy_attendance(school_id,id,"personId",kind,code,name,"className",year,date,"inTime","outTime","inAt","outAt","inCapturedAt","outCapturedAt","inDevice","outDevice",status) values(target_school,r->>'id',r->>'personId',r->>'kind',r->>'code',r->>'name',coalesce(r->>'className',''),r->>'year',(r->>'date')::date,r->>'inTime',r->>'outTime',(r->>'inAt')::timestamptz,(r->>'outAt')::timestamptz,(r->>'inCapturedAt')::timestamptz,(r->>'outCapturedAt')::timestamptz,r->>'inDevice',r->>'outDevice',r->>'status');
 end loop;
 for r in select value from jsonb_array_elements(bundle->'portraits') loop pid:=r->>'id';q:=r->>'jpeg';if q is null or length(q)>136536 then raise exception 'Foto tidak valid';end if;insert into public.hy_portraits values(target_school,pid,q);update public.hy_people set "hasPhoto"=true where school_id=target_school and id=pid;end loop;
 select count(*) into a_count from public.hy_attendance where school_id=target_school;if a_count<>jsonb_array_length(bundle->'attendance') then raise exception 'Jumlah absensi berbeda';end if;
 update public.hy_schools set "waEnabled"=false where id=target_school;
 insert into public.hy_audit(school_id,action,detail) values(target_school,'legacy.import',jsonb_build_object('people',jsonb_array_length(bundle->'people'),'attendance',a_count));
end$$;
commit;
