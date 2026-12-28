-- HadirYuk 0.6.0; additive, safe to rerun after core migration.
-- Only the signed-in active school administrator/operator can list their own approved devices.
begin;
create or replace function public.hy_my_scanner_stations(p_school_id text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); result jsonb;
begin
 if u is null or not exists(select 1 from public.hy_members m
  where m.school_id=p_school_id and m.id=u and m.active and m.role in ('admin','operator')) then
  raise exception 'Akses stasiun ditolak' using errcode='42501';
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'name',d.name) order by d.name,d.id),'[]'::jsonb)
 into result from public.hy_devices d where d.school_id=p_school_id and d.uid=u and d.active;
 return jsonb_build_object('stations',result,'serverTime',statement_timestamp());
end $$;
revoke all on function public.hy_my_scanner_stations(text) from public,anon,authenticated;
grant execute on function public.hy_my_scanner_stations(text) to authenticated;
commit;
