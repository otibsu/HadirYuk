-- HadirYuk 0.4.2: additive migration. Run AFTER existing core/WhatsApp migrations.
begin;
create table if not exists public.hy_superadmins (
  id uuid primary key references auth.users(id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.hy_superadmins enable row level security;
revoke all on public.hy_superadmins from public, anon, authenticated;
grant select on public.hy_superadmins to authenticated;
drop policy if exists hy_superadmin_own on public.hy_superadmins;
create policy hy_superadmin_own on public.hy_superadmins for select to authenticated using (id = auth.uid());
create or replace function hy_private.is_superadmin() returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.hy_superadmins a where a.id=auth.uid() and a.active);
$$;
revoke all on function hy_private.is_superadmin() from public, anon, authenticated;
grant execute on function hy_private.is_superadmin() to authenticated;
-- Existing policies and RPC checks share this helper. Only an active global administrator
-- gains administrative access; no membership rows or auth metadata need to be forged.
create or replace function hy_private.member(s text, roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.hy_members m where m.school_id=s and m.id=auth.uid() and m.active and m.role=any(roles))
 or (coalesce('admin'=any(roles),false) and roles is distinct from array['admin','operator'] and hy_private.is_superadmin());
$$;
revoke all on function hy_private.member(text,text[]) from public, anon, authenticated;
grant execute on function hy_private.member(text,text[]) to authenticated;
drop policy if exists hy_global_user_read on public.hy_users;
create policy hy_global_user_read on public.hy_users for select to authenticated using (hy_private.is_superadmin());
-- No direct writes to any table. Global operations have a separate role check and audit trail.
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
commit;
