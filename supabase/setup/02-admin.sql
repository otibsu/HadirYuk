-- Edit the 3 values below. Create user through Authentication > Users first.
-- Run in SQL Editor as project owner, not from the browser app.
begin;
do $$
declare admin_email text:='GANTI_EMAIL_ADMIN'; school_name text:='GANTI_NAMA_SEKOLAH'; target_school text:='sekolah-001'; uid uuid;
begin
 if admin_email='GANTI_EMAIL_ADMIN' or school_name='GANTI_NAMA_SEKOLAH' then raise exception 'Isi email dan nama sekolah dulu';end if;
 select id into uid from auth.users where lower(email)=lower(admin_email);if uid is null then raise exception 'Akun Auth belum dibuat';end if;
 if exists(select 1 from public.hy_users where id=uid and "schoolId"<>target_school) then raise exception 'Akun sudah terhubung ke sekolah lain';end if;
 insert into public.hy_schools(id,name,year) values(target_school,school_name,'2026/2027') on conflict(id) do nothing;
 insert into public.hy_members(school_id,id,role,active) values(target_school,uid,'admin',true) on conflict(school_id,id) do nothing;
 if not exists(select 1 from public.hy_members where school_id=target_school and id=uid and role='admin' and active) then raise exception 'Keanggotaan sudah ada dan bukan admin aktif';end if;
 insert into public.hy_users(id,"schoolId") values(uid,target_school) on conflict(id) do nothing;
end$$;
commit;
