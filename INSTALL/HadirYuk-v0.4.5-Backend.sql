-- Apply after successful 0.4.2. No destructive operations.
-- HadirYuk 0.4.4. Apply after 0.4.2 migration; preserves existing data.
begin;
create table if not exists hy_private.provision_limits (
 actor uuid primary key references auth.users(id) on delete cascade,
 window_start timestamptz not null, attempts integer not null check(attempts>=0)
);
revoke all on hy_private.provision_limits from public, anon, authenticated;
-- Called with the verified caller JWT. Database, not UI, checks AAL and authority.
create or replace function public.hy_provision_reserve(p_school text,p_role text) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=auth.uid(); n integer;
begin
 if not hy_private.is_superadmin() or coalesce(auth.jwt()->>'aal','')<>'aal2' then
  raise exception 'Super Admin aktif dan MFA wajib' using errcode='42501'; end if;
 if p_role is null or p_role not in ('admin','principal','operator','superadmin') then raise exception 'Role tidak valid' using errcode='22023'; end if;
 if p_role='superadmin' then
  if p_school is not null then raise exception 'Super Admin tidak memakai sekolah' using errcode='22023'; end if;
 elsif p_school is null or not exists(select 1 from public.hy_schools where id=p_school) then raise exception 'Sekolah tidak ditemukan' using errcode='22023'; end if;
 insert into hy_private.provision_limits as l(actor,window_start,attempts) values(v_actor,now(),1)
 on conflict on constraint provision_limits_pkey do update set attempts=case when l.window_start<=now()-interval '10 minutes' then 1 else least(l.attempts+1,11) end,
 window_start=case when l.window_start<=now()-interval '10 minutes' then now() else l.window_start end
 returning attempts into n;
 return n<=10;
end $$;
revoke all on function public.hy_provision_reserve(text,text) from public,anon,authenticated;
grant execute on function public.hy_provision_reserve(text,text) to authenticated;
-- ONLY the trusted Edge Function can finalize a newly created Auth account.
create or replace function public.hy_provision_attach(p_actor uuid,p_target uuid,p_email text,p_school text,p_role text,p_nonce text) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.hy_superadmins where id=p_actor and active for update;
 if not found then raise exception 'Super Admin tidak aktif' using errcode='42501'; end if;
 if p_actor=p_target or p_target is null or p_role is null or p_role not in ('admin','principal','operator','superadmin') then raise exception 'Target atau role tidak valid' using errcode='22023'; end if;
 perform 1 from auth.users where id=p_target and lower(email)=lower(p_email) and email_confirmed_at is not null and raw_app_meta_data->>'hy_provision_nonce'=p_nonce for update;
 if not found then raise exception 'Akun Auth tidak ditemukan' using errcode='22023'; end if;
 if exists(select 1 from public.hy_users where id=p_target) or exists(select 1 from public.hy_members where id=p_target) or exists(select 1 from public.hy_superadmins where id=p_target) then raise exception 'Akun sudah memiliki akses' using errcode='22023'; end if;
 if p_role='superadmin' then
  if p_school is not null then raise exception 'School ID tidak boleh diisi' using errcode='22023'; end if;
  insert into public.hy_superadmins(id,active) values(p_target,true);
 else
  perform 1 from public.hy_schools where id=p_school for share;
  if not found then raise exception 'Sekolah tidak ditemukan' using errcode='22023'; end if;
  insert into public.hy_members(school_id,id,role,active) values(p_school,p_target,p_role,true);
  insert into public.hy_users(id,"schoolId") values(p_target,p_school);
 end if;
 insert into public.hy_audit(school_id,uid,action,detail) values(p_school,p_actor,'superadmin.createUser',jsonb_build_object('targetUid',p_target,'role',p_role));
end $$;
revoke all on function public.hy_provision_attach(uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.hy_provision_attach(uuid,uuid,text,text,text,text) to service_role;

-- Prevent bypass via the existing membership RPC. Other actions unchanged.
create or replace function public.hy_superadmin_action(action text, payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare sid text; nm text; yr text; target_email text; target_uid uuid; target_role text; target_active boolean; previous_school text; d date := (now() at time zone 'Asia/Jakarta')::date; result jsonb; start_at int;
begin
 if not hy_private.is_superadmin() then raise exception 'Khusus Super Admin aktif' using errcode='42501'; end if;
 case action
 when 'summary' then
   return jsonb_build_object('schools',(select count(*) from public.hy_schools),
    'students',(select count(*) from public.hy_people where active and kind='student'),
    'staff',(select count(*) from public.hy_people where active and kind in ('teacher','employee')),
    'attendanceToday',(select count(*) from public.hy_attendance where date=d and "inAt" is not null),
    'date',d);
 when 'createSchool' then
   sid:=hy_private.txt(payload->>'schoolId',80,true); nm:=hy_private.txt(payload->>'name',120,true); yr:=payload->>'year';
   if sid !~ '^[A-Za-z0-9_-]+$' or not coalesce(hy_private.year_ok(yr),false) then raise exception 'ID sekolah atau tahun ajaran tidak valid' using errcode='22023'; end if;
   insert into public.hy_schools(id,name,year) values(sid,nm,yr);
   perform hy_private.log(sid,'superadmin.createSchool',jsonb_build_object('schoolId',sid));
   return jsonb_build_object('ok',true);
 when 'listMembers' then
   sid:=hy_private.txt(payload->>'schoolId',80,true); start_at:=coalesce((payload->>'offset')::int,0);
   if start_at<0 then raise exception 'Offset tidak valid' using errcode='22023'; end if;
   select coalesce(jsonb_agg(to_jsonb(t) order by t.email,t.id),'[]'::jsonb) into result from (
     select m.id,a.email,m.role,m.active from public.hy_members m join auth.users a on a.id=m.id
     where m.school_id=sid order by a.email,m.id limit 51 offset start_at
   ) t;
   return result;
 when 'setMember' then
   if coalesce(auth.jwt()->>'aal','')<>'aal2' then raise exception 'Verifikasi MFA wajib untuk mengubah akses' using errcode='42501'; end if;
   sid:=hy_private.txt(payload->>'schoolId',80,true); target_email:=lower(hy_private.txt(payload->>'email',254,true)); target_role:=payload->>'role'; target_active:=coalesce((payload->>'active')::boolean,true);
   if target_role is null or target_role not in ('admin','principal','operator') then raise exception 'Role sekolah tidak valid' using errcode='22023'; end if;
   perform 1 from public.hy_schools where id=sid for update;
   if not found then raise exception 'Sekolah tidak ditemukan' using errcode='22023'; end if;
   select id into target_uid from auth.users where lower(email)=target_email and email_confirmed_at is not null for update;
   if target_uid is null then raise exception 'Buat dan konfirmasi akun di Authentication terlebih dahulu' using errcode='22023'; end if;
   if exists(select 1 from public.hy_superadmins where id=target_uid and active) then raise exception 'Super Admin tidak memerlukan keanggotaan sekolah' using errcode='22023'; end if;
   select "schoolId" into previous_school from public.hy_users where id=target_uid;
   if previous_school is not null and previous_school<>sid then raise exception 'Akun sudah dipetakan ke sekolah lain. Pemindahan harus ditinjau terpisah.' using errcode='22023'; end if;
   if exists(select 1 from public.hy_members where id=target_uid and school_id<>sid) then raise exception 'Akun memiliki keanggotaan sekolah lain' using errcode='22023'; end if;
   insert into public.hy_members(school_id,id,role,active) values(sid,target_uid,target_role,target_active)
   on conflict(school_id,id) do update set role=excluded.role,active=excluded.active;
   insert into public.hy_users(id,"schoolId") values(target_uid,sid) on conflict(id) do nothing;
   -- Detect concurrent mapping rather than silently creating an inconsistent account.
   if not exists(select 1 from public.hy_users where id=target_uid and "schoolId"=sid) then raise exception 'Pemetaan akun berubah' using errcode='22023'; end if;
   perform hy_private.log(sid,'superadmin.setMember',jsonb_build_object('targetUid',target_uid,'role',target_role,'active',target_active));
   return jsonb_build_object('ok',true);
 else raise exception 'Aksi Super Admin tidak dikenal' using errcode='22023';
 end case;
end$$;
revoke all on function public.hy_superadmin_action(text,jsonb) from public, anon, authenticated;
grant execute on function public.hy_superadmin_action(text,jsonb) to authenticated;

create or replace function public.hy_provision_status() returns boolean
language plpgsql stable security definer set search_path='' as $$
begin
 if not hy_private.is_superadmin() then raise exception 'Khusus Super Admin aktif' using errcode='42501'; end if;
 return to_regprocedure('public.hy_provision_reserve(text,text)') is not null
    and to_regprocedure('public.hy_provision_attach(uuid,uuid,text,text,text,text)') is not null
    and to_regclass('hy_private.provision_limits') is not null;
end $$;
revoke all on function public.hy_provision_status() from public,anon,authenticated;
grant execute on function public.hy_provision_status() to authenticated;
notify pgrst, 'reload schema';
commit;
