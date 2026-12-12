-- Optional: create a separate operator or principal using Auth > Users before executing.
begin;
do $$declare target_email text:='GANTI_EMAIL';target_school text:='sekolah-001';target_role text:='operator';uid uuid;begin
 if target_role not in ('operator','principal') then raise exception 'Role tidak valid';end if;
 select id into uid from auth.users where lower(email)=lower(target_email);if uid is null then raise exception 'Buat akun Auth dahulu';end if;
 if exists(select 1 from public.hy_users where id=uid) then raise exception 'Akun sudah terdaftar. Gunakan peninjauan role manual';end if;
 insert into public.hy_members(school_id,id,role,active) values(target_school,uid,target_role,true);
 insert into public.hy_users(id,"schoolId") values(uid,target_school);
end$$;
commit;
