-- Run in SQL Editor as project administrator after 202612120003_superadmin.sql.
-- Replace only the email below. Do not run with an unverified or shared account.
begin;
do $$
declare target_email text := 'GANTI_EMAIL_SUPERADMIN'; target_uid uuid;
begin
 select id into target_uid from auth.users where lower(email)=lower(target_email) and email_confirmed_at is not null;
 if target_uid is null then raise exception 'Akun Authentication belum dibuat atau belum dikonfirmasi'; end if;
 insert into public.hy_superadmins(id,active) values(target_uid,true)
 on conflict(id) do update set active=true;
 insert into public.hy_audit(school_id,uid,action,detail) values(null,target_uid,'superadmin.bootstrap',jsonb_build_object('targetUid',target_uid));
end$$;
commit;
