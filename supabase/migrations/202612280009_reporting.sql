-- HadirYuk 0.8.0 — additive reporting only. No attendance mutation, no new grants on tables.
begin;
create or replace function hy_private.report_validate(p_school text,p_from date,p_to date,p_kind text,p_class text,p_search text)
returns void language plpgsql stable set search_path='' as $$
begin
 if auth.uid() is null or not hy_private.member(p_school,array['admin','principal']) then
  raise exception 'Akses laporan ditolak' using errcode='42501';end if;
 if not exists(select 1 from public.hy_schools where id=p_school) then raise exception 'Sekolah tidak ditemukan' using errcode='22023';end if;
 if p_from is null or p_to is null or p_from<date '2000-01-01' or p_to>(statement_timestamp() at time zone 'Asia/Jakarta')::date
  or p_to<p_from or p_to-p_from>92 or p_kind is null or p_kind not in ('all','student','teacher','employee')
  or coalesce(length(p_class),0)>80 or p_search is null or length(p_search)>100 then
  raise exception 'Filter tidak valid; pilih periode maksimal 93 hari hingga hari ini.' using errcode='22023';end if;
end$$;

create or replace function public.hy_report_analytics(p_school text,p_from date,p_to date,p_kind text default 'all',p_class text default null,p_search text default '')
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 perform hy_private.report_validate(p_school,p_from,p_to,p_kind,p_class,p_search);
 with scope as materialized (
  select a."personId",a.name,a.code,a.kind,a."className",a.year,a.date,a.id,a.status,a."outAt"
  from public.hy_attendance a where a.school_id=p_school and a.date between p_from and p_to
   and (p_kind='all' or a.kind=p_kind)
 ), filtered as materialized (
  select * from scope where (p_class is null or "className"=p_class)
   and (p_search='' or position(lower(p_search) in lower(name||' '||code))>0)
 ), totals as (select count(*)::integer as total,
  count(*) filter(where status in ('Hadir','Terlambat'))::integer as present,
  count(*) filter(where status='Terlambat')::integer as late,
  count(*) filter(where "outAt" is not null)::integer as "out",
  count(*) filter(where status='Izin')::integer as izin,
  count(*) filter(where status='Sakit')::integer as sakit,
  count(*) filter(where status='Alpa')::integer as alpa,
  count(*) filter(where status='Dispensasi')::integer as dispensasi from filtered),
 daily as (select date,count(*)::integer as total,
  count(*) filter(where status in ('Hadir','Terlambat'))::integer as present,
  count(*) filter(where status='Terlambat')::integer as late,
  count(*) filter(where "outAt" is not null)::integer as "out",
  count(*) filter(where status='Izin')::integer as izin,
  count(*) filter(where status='Sakit')::integer as sakit,
  count(*) filter(where status='Alpa')::integer as alpa,
  count(*) filter(where status='Dispensasi')::integer as dispensasi from filtered group by date),
 class_rows as materialized (
  select kind,"className",year,count(*)::integer as total,
  count(*) filter(where status in ('Hadir','Terlambat'))::integer as present,
  count(*) filter(where status='Terlambat')::integer as late,
  count(*) filter(where "outAt" is not null)::integer as "out",
  count(*) filter(where status='Izin')::integer as izin,
  count(*) filter(where status='Sakit')::integer as sakit,
  count(*) filter(where status='Alpa')::integer as alpa,
  count(*) filter(where status='Dispensasi')::integer as dispensasi from filtered group by kind,"className",year
 ), person_rows as materialized (
  select "personId",kind,"className",year,(array_agg(name order by date desc,id desc))[1] as name,
   (array_agg(code order by date desc,id desc))[1] as code,count(*)::integer as total,
  count(*) filter(where status in ('Hadir','Terlambat'))::integer as present,
  count(*) filter(where status='Terlambat')::integer as late,
  count(*) filter(where "outAt" is not null)::integer as "out",
  count(*) filter(where status='Izin')::integer as izin,
  count(*) filter(where status='Sakit')::integer as sakit,
  count(*) filter(where status='Alpa')::integer as alpa,
  count(*) filter(where status='Dispensasi')::integer as dispensasi
   from filtered group by "personId",kind,"className",year
 ), options as (select distinct "className" from scope order by "className" limit 501),
 class_page as (select * from class_rows order by kind,year,"className" limit 1000),
 person_page as (select * from person_rows order by name,"personId",year,"className" limit 5000),
 late_top as (select * from person_rows where late>0 order by late desc,name,"personId",year,"className" limit 10),
 alpa_top as (select * from person_rows where alpa>0 order by alpa desc,name,"personId",year,"className" limit 10)
 select jsonb_build_object(
  'from',p_from,'to',p_to,'generatedAt',statement_timestamp(),
  'totals',(select to_jsonb(t) from totals t),
  'daily',coalesce((select jsonb_agg(to_jsonb(d) order by d.date) from daily d),'[]'::jsonb),
  'classes',coalesce((select jsonb_agg(to_jsonb(c) order by c.kind,c.year,c."className") from class_page c),'[]'::jsonb),
  'classCount',(select count(*) from class_rows),
  'people',coalesce((select jsonb_agg(to_jsonb(p) order by p.name,p."personId",p.year,p."className") from person_page p),'[]'::jsonb),
  'peopleCount',(select count(*) from person_rows),
  'lateTop',coalesce((select jsonb_agg(to_jsonb(l) order by l.late desc,l.name,l."personId",l.year,l."className") from late_top l),'[]'::jsonb),
  'alpaTop',coalesce((select jsonb_agg(to_jsonb(l) order by l.alpa desc,l.name,l."personId",l.year,l."className") from alpa_top l),'[]'::jsonb),
  'classOptions',coalesce((select jsonb_agg(o."className" order by o."className") from options o),'[]'::jsonb)
 ) into result;
 return result;
end$$;

create or replace function public.hy_report_details(p_school text,p_from date,p_to date,p_kind text default 'all',p_class text default null,p_search text default '',p_offset integer default 0,p_export boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; total bigint;
begin
 perform hy_private.report_validate(p_school,p_from,p_to,p_kind,p_class,p_search);
 if p_offset is null or p_offset<0 or p_offset>1000000 or p_export is null or (p_export and p_offset<>0) then
  raise exception 'Permintaan halaman tidak valid' using errcode='22023';end if;
 with filtered as materialized (
  select a.id,a.name,a.code,a.kind,a."className",a.year,a.date,a."inTime",a."outTime",a.status
  from public.hy_attendance a where a.school_id=p_school and a.date between p_from and p_to
   and (p_kind='all' or a.kind=p_kind) and (p_class is null or a."className"=p_class)
   and (p_search='' or position(lower(p_search) in lower(a.name||' '||a.code))>0)
 ), counted as (select count(*) as n from filtered),
 page_rows as (
  select * from filtered where not p_export or (select n from counted)<=5000
  order by date,name,id limit (case when p_export then 5000 else 100 end) offset p_offset
 )
 select jsonb_build_object('total',(select n from counted),'generatedAt',statement_timestamp(),
 'rows',coalesce((select jsonb_agg(to_jsonb(r) order by r.date,r.name,r.id) from page_rows r),'[]'::jsonb))
 into result;
 total:=(result->>'total')::bigint;
 if p_export and total>5000 then raise exception 'Lebih dari 5.000 catatan. Sempitkan filter untuk ekspor detail; ringkasan tetap tersedia.' using errcode='22023';end if;
 return result;
end$$;
revoke all on function hy_private.report_validate(text,date,date,text,text,text) from public,anon,authenticated;
revoke all on function public.hy_report_analytics(text,date,date,text,text,text),public.hy_report_details(text,date,date,text,text,text,integer,boolean) from public,anon,authenticated;
grant execute on function public.hy_report_analytics(text,date,date,text,text,text),public.hy_report_details(text,date,date,text,text,text,integer,boolean) to authenticated;
commit;
