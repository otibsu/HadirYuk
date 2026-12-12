-- HadirYuk 0.4.5: read-only diagnostic; run after 0.4.4 user-admin migration.
begin;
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
