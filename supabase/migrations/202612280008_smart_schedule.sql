-- HadirYuk v0.7.0. Additive, transactionally applied, safe to rerun.
-- School schedule versions only take effect tomorrow WIB. Historical schedules cannot be edited by clients.
begin;
create table if not exists public.hy_schedule_versions(
 school_id text not null references public.hy_schools(id),
 effective_from date not null,
 revision integer not null check(revision>0),
 config jsonb not null,
 updated_at timestamptz not null default now(),
 updated_by uuid not null,
 primary key(school_id,effective_from),
 unique(school_id,revision)
);
alter table public.hy_schedule_versions enable row level security;
revoke all on public.hy_schedule_versions from public,anon,authenticated;

create or replace function hy_private.schedule_validate_days(v jsonb) returns void
language plpgsql immutable set search_path='' as $$
declare r jsonb; g integer; h text;
begin
 if jsonb_typeof(v) is distinct from 'array' or jsonb_array_length(v)<>7 then raise exception 'Jadwal harus memuat tujuh hari' using errcode='22023';end if;
 for r in select value from jsonb_array_elements(v) loop
  if jsonb_typeof(r) is distinct from 'object' or (select count(*) from jsonb_object_keys(r))<>6
   or jsonb_typeof(r->'active') is distinct from 'boolean' or jsonb_typeof(r->'strict') is distinct from 'boolean'
   or jsonb_typeof(r->'grace') is distinct from 'number' or coalesce(r->>'grace','') !~ '^(0|[1-9][0-9]{0,2})$' then
   raise exception 'Format aturan harian tidak valid' using errcode='22023';end if;
  foreach h in array array['open','start','end'] loop
   if jsonb_typeof(r->h) is distinct from 'string' or coalesce(r->>h,'') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Jam harus HH:MM' using errcode='22023';end if;
  end loop;
  g:=(r->>'grace')::integer;
  if g>120 or (r->>'open')>(r->>'start') or (r->>'start')>=(r->>'end')
    or extract(epoch from ((r->>'end')::time-(r->>'start')::time))/60<g then
   raise exception 'Urutan jam atau toleransi tidak valid; jadwal lintas tengah malam belum didukung' using errcode='22023';end if;
 end loop;
end$$;
create or replace function hy_private.schedule_config(s text,d date) returns jsonb
language sql stable set search_path='' as $$
 select v.config from public.hy_schedule_versions v where v.school_id=s and v.effective_from<=d order by v.effective_from desc limit 1
$$;
create or replace function hy_private.schedule_rule_from(cfg jsonb,k text,c text,d date) returns jsonb
language plpgsql immutable set search_path='' as $$
declare h jsonb; days jsonb; r jsonb;
begin
 if cfg is null or cfg->'enabled' is distinct from 'true'::jsonb then return null;end if;
 select value into h from jsonb_array_elements(cfg->'holidays') where value->>'date'=d::text limit 1;
 if found then return jsonb_build_object('active',false,'reason',h->>'label');end if;
 days:=cfg->'weekly'->k;
 if k='student' then
  select value->'days' into r from jsonb_array_elements(cfg->'classes') where value->>'name'=c limit 1;
  if found then days:=r;end if;
 end if;
 r:=days->((extract(isodow from d)::integer)-1);
 return r;
end$$;
create or replace function hy_private.schedule_rule(s text,k text,c text,d date) returns jsonb
language sql stable set search_path='' as $$
 select hy_private.schedule_rule_from(hy_private.schedule_config(s,d),k,c,d)
$$;
create or replace function hy_private.schedule_late(rule jsonb,tm text,fallback text) returns text
language plpgsql immutable set search_path='' as $$
declare threshold integer; minutes integer;
begin
 if rule is null or rule->'active' is distinct from 'true'::jsonb then return case when left(tm,5)>fallback then 'Terlambat' else 'Hadir' end;end if;
 threshold:=extract(epoch from (rule->>'start')::time)::integer/60+(rule->>'grace')::integer;
 minutes:=extract(epoch from left(tm,5)::time)::integer/60;
 return case when minutes>threshold then 'Terlambat' else 'Hadir' end;
end$$;
create or replace function hy_private.schedule_check_scan(rule jsonb,m text,tm text) returns void
language plpgsql immutable set search_path='' as $$
begin
 if rule is null then return;end if;
 if rule->'active' is distinct from 'true'::jsonb then raise exception 'Hari nonaktif/libur. Hubungi admin untuk absensi manual.' using errcode='22023';end if;
 if rule->'strict'='true'::jsonb then
  if m='in' and (left(tm,5)<rule->>'open' or left(tm,5)>=rule->>'end') then raise exception 'Di luar jam scan masuk (% – sebelum %)',rule->>'open',rule->>'end' using errcode='22023';end if;
  if m='out' and left(tm,5)<rule->>'end' then raise exception 'Belum waktunya pulang (% WIB)',rule->>'end' using errcode='22023';end if;
 end if;
end$$;

create or replace function public.hy_get_schedule(p_school text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare d date:=(statement_timestamp() at time zone 'Asia/Jakarta')::date; sch public.hy_schools; rev integer;
begin
 if auth.uid() is null or not hy_private.member(p_school,array['admin','principal','operator']) then raise exception 'Akses jadwal ditolak' using errcode='42501';end if;
 select * into sch from public.hy_schools where id=p_school;
 if not found then raise exception 'Sekolah tidak ditemukan' using errcode='22023';end if;
 select coalesce(max(v.revision),0) into rev from public.hy_schedule_versions v where v.school_id=p_school;
 return jsonb_build_object('today',d,'effectiveFrom',d+1,'revision',rev,
  'current',hy_private.schedule_config(p_school,d),'next',hy_private.schedule_config(p_school,d+1),
  'planned',exists(select 1 from public.hy_schedule_versions v where v.school_id=p_school and v.effective_from=d+1),
  'legacyLateAfter',sch."lateAfter");
end$$;

create or replace function public.hy_save_schedule(p_school text,p_revision integer,p_effective date,p_config jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d date; sch public.hy_schools; rev integer; r jsonb; k text; names text[]:='{}'; dates text[]:='{}'; val text; parsed date;
begin
 if auth.uid() is null then raise exception 'Login diperlukan' using errcode='42501';end if;
 sch:=hy_private.lock_school(p_school,array['admin']);
 d:=(clock_timestamp() at time zone 'Asia/Jakarta')::date+1;
 select coalesce(max(v.revision),0) into rev from public.hy_schedule_versions v where v.school_id=p_school;
 if p_revision is distinct from rev or p_effective is distinct from d then raise exception 'Jadwal/tanggal berubah. Muat ulang sebelum menyimpan.' using errcode='40001';end if;
 if jsonb_typeof(p_config) is distinct from 'object' or octet_length(p_config::text)>100000
  or (select count(*) from jsonb_object_keys(p_config))<>4
  or jsonb_typeof(p_config->'enabled') is distinct from 'boolean'
  or jsonb_typeof(p_config->'weekly') is distinct from 'object'
  or (select count(*) from jsonb_object_keys(p_config->'weekly'))<>3
  or jsonb_typeof(p_config->'classes') is distinct from 'array' or jsonb_array_length(p_config->'classes')>40
  or jsonb_typeof(p_config->'holidays') is distinct from 'array' or jsonb_array_length(p_config->'holidays')>120 then
  raise exception 'Konfigurasi jadwal tidak valid atau terlalu besar' using errcode='22023';end if;
 foreach k in array array['student','teacher','employee'] loop perform hy_private.schedule_validate_days(p_config->'weekly'->k);end loop;
 for r in select value from jsonb_array_elements(p_config->'classes') loop
  val:=r->>'name';
  if jsonb_typeof(r) is distinct from 'object' or (select count(*) from jsonb_object_keys(r))<>2
   or jsonb_typeof(r->'name') is distinct from 'string' or val=any(names)
   or not exists(select 1 from public.hy_classes where school_id=p_school and name=val) then raise exception 'Kelas khusus tidak valid atau ganda' using errcode='22023';end if;
  names:=array_append(names,val);perform hy_private.schedule_validate_days(r->'days');
 end loop;
 for r in select value from jsonb_array_elements(p_config->'holidays') loop
  val:=r->>'date';
  if jsonb_typeof(r) is distinct from 'object' or (select count(*) from jsonb_object_keys(r))<>2
   or jsonb_typeof(r->'date') is distinct from 'string' or coalesce(val,'') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$' or val=any(dates)
   or jsonb_typeof(r->'label') is distinct from 'string' or length(btrim(r->>'label')) not between 1 and 80 then raise exception 'Tanggal/nama libur tidak valid atau ganda' using errcode='22023';end if;
  parsed:=val::date;if parsed::text<>val then raise exception 'Tanggal libur tidak valid' using errcode='22023';end if;
  dates:=array_append(dates,val);
 end loop;
 insert into public.hy_schedule_versions(school_id,effective_from,revision,config,updated_by)
 values(p_school,d,rev+1,p_config,auth.uid())
 on conflict(school_id,effective_from) do update set revision=excluded.revision,config=excluded.config,updated_at=now(),updated_by=excluded.updated_by;
 perform hy_private.log(p_school,'school.schedule.save',jsonb_build_object('revision',rev+1,'effectiveFrom',d,'enabled',p_config->'enabled'));
 return jsonb_build_object('revision',rev+1,'effectiveFrom',d);
end$$;

-- Today's missing records: admin only; never writes Alpa or exposes card tokens, guardian data or phone numbers.
create or replace function public.hy_missing_today(p_school text,p_kind text default 'all',p_search text default '',p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare d date:=(statement_timestamp() at time zone 'Asia/Jakarta')::date; tm text:=to_char(statement_timestamp() at time zone 'Asia/Jakarta','HH24:MI'); cfg jsonb; late text; response jsonb;
begin
 if auth.uid() is null or not hy_private.member(p_school,array['admin']) then raise exception 'Khusus administrator sekolah' using errcode='42501';end if;
 if p_kind is null or p_kind not in ('all','student','teacher','employee') or p_offset is null or p_offset not between 0 and 100000 or p_search is null or length(p_search)>100 then raise exception 'Filter tidak valid' using errcode='22023';end if;
 cfg:=hy_private.schedule_config(p_school,d);
 select "lateAfter" into late from public.hy_schools where id=p_school;
 with candidates as materialized (
  select p.id,p.name,p.code,p.kind,p."className",hy_private.schedule_rule_from(cfg,p.kind,p."className",d) as rule
  from public.hy_people p where p.school_id=p_school and p.active and (p_kind='all' or p.kind=p_kind)
  and (p_search='' or position(lower(p_search) in lower(p.name||' '||p.code||' '||p."className"))>0)
  and not exists(select 1 from public.hy_attendance a where a.school_id=p_school and a."personId"=p.id and a.date=d)
 ), eligible as materialized (
  select id,name,code,kind,"className",hy_private.schedule_late(rule,tm,late)='Terlambat' as "pastDue" from candidates where rule is null or rule->'active'='true'::jsonb
 ), page_rows as (select * from eligible order by name,id limit 50 offset p_offset)
 select jsonb_build_object('date',d,'time',tm,'scheduled',coalesce(cfg->'enabled'='true'::jsonb,false),'total',(select count(*) from eligible),
 'pastDue',(select count(*) from eligible where "pastDue"),'rows',coalesce((select jsonb_agg(to_jsonb(pr) order by pr.name,pr.id) from page_rows pr),'[]'::jsonb))
 into response;
 return response;
end$$;
revoke all on function hy_private.schedule_validate_days(jsonb),hy_private.schedule_config(text,date),hy_private.schedule_rule_from(jsonb,text,text,date),hy_private.schedule_rule(text,text,text,date),hy_private.schedule_late(jsonb,text,text),hy_private.schedule_check_scan(jsonb,text,text) from public,anon,authenticated;
revoke all on function public.hy_get_schedule(text),public.hy_save_schedule(text,integer,date,jsonb),public.hy_missing_today(text,text,text,integer) from public,anon,authenticated;
grant execute on function public.hy_get_schedule(text),public.hy_save_schedule(text,integer,date,jsonb),public.hy_missing_today(text,text,text,integer) to authenticated;

-- Refuse to overwrite a customized attendance RPC. Existing supported v0.4.0 body or v0.7.0 body only.
do $$begin
 if not exists(select 1 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.oid=to_regprocedure('public.hy_action(text,jsonb)') and md5(regexp_replace(p.prosrc,'[[:space:]]+','','g')) in ('b9603ec2fd3e11a48e2d07ed49fe88f2','374db61b5fd81b72c1bbb27a8340888d')) then
 raise exception 'Versi hy_action berbeda dari sumber HadirYuk yang didukung. Tidak ada migrasi diterapkan. Hubungi maintainer.';
 end if;
end$$;
create or replace function public.hy_action(action text,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare s text:=payload->>'schoolId'; u uuid:=auth.uid(); sch public.hy_schools; p public.hy_people; a public.hy_attendance; dv public.hy_devices; ev public.hy_events; r jsonb; x jsonb; res jsonb; results jsonb:='[]'; i int:=0; q text; mid text; eid text; fp text; m text; st text; d date; now_at timestamptz:=clock_timestamp(); local_at timestamp:=now_at at time zone 'Asia/Jakarta'; tm text:=to_char(local_at,'HH24:MI:SS'); cap timestamptz; it text; ot text; prev jsonb; old_row jsonb; n int; y text; row_count int; duplicate_scan boolean:=false; b bytea; schedule_rule jsonb;
begin
 if action='getSystemHealth' then if not hy_private.member(s,array['admin','principal','operator']) then raise exception 'Akses ditolak' using errcode='42501';end if;return jsonb_build_object('ok',true,'version','0.4.0','serverTime',now_at,'role',(select role from public.hy_members where school_id=s and id=u));end if;
 if action='scanAttendance' then sch:=hy_private.lock_school(s,array['admin','operator']);else sch:=hy_private.lock_school(s,array['admin']);end if;
 now_at:=clock_timestamp();local_at:=now_at at time zone 'Asia/Jakarta';tm:=to_char(local_at,'HH24:MI:SS');
 case action
 when 'saveSchool' then r:=payload->'profile';y:=r->>'year';if not coalesce(hy_private.year_ok(y),false) or coalesce(r->>'lateAfter','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Tahun/jam tidak valid' using errcode='22023';end if;if y<>sch.year and exists(select 1 from public.hy_people where school_id=s) then raise exception 'Gunakan menu Tahun Ajaran' using errcode='22023';end if;update public.hy_schools set name=hy_private.txt(r->>'name',120,true),year=y,"lateAfter"=r->>'lateAfter',npsn=hy_private.txt(r->>'npsn',20),address=hy_private.txt(r->>'address',240),"waEnabled"=coalesce((r->>'waEnabled')::boolean,false),"waMode"=coalesce(r->>'waMode','both'),"waDailyLimit"=coalesce((r->>'waDailyLimit')::int,100) where id=s;
 when 'saveClass' then mid:=hy_private.txt(payload->>'name',80,true);insert into public.hy_classes(school_id,name) values(s,mid) on conflict(school_id,lower(name)) do nothing;
 when 'savePerson' then return hy_private.save_person(s,payload->'person');
 when 'importPeople' then if jsonb_typeof(payload->'rows') is distinct from 'array' or jsonb_array_length(payload->'rows') not between 1 and 20 then raise exception 'Batch 1–20 profil' using errcode='22023';end if;for r in select value from jsonb_array_elements(payload->'rows') loop begin res:=hy_private.save_person(s,r);results:=results||jsonb_build_array(res||jsonb_build_object('index',i,'ok',true));exception when others then results:=results||jsonb_build_array(jsonb_build_object('index',i,'ok',false,'error',case when sqlstate='22023' then sqlerrm else 'Gagal menyimpan profil' end));end;i:=i+1;end loop;return jsonb_build_object('results',results);
 when 'cardAction' then mid:=payload->>'personId';select * into p from public.hy_people where school_id=s and id=mid;if not found then raise exception 'Profil tidak ditemukan' using errcode='22023';end if;m:=payload->>'action';if m in ('replace','block') then update public.hy_credentials set active=false where school_id=s and id=hy_private.digest(p.qr);if m='replace' then q:=hy_private.token();insert into public.hy_credentials values(s,hy_private.digest(q),mid,true);update public.hy_people set qr=q,"cardActive"=true where school_id=s and id=mid;else update public.hy_people set "cardActive"=false where school_id=s and id=mid;end if;elsif m in ('archive','activate') then update public.hy_people set active=(m='activate') where school_id=s and id=mid;else raise exception 'Aksi tidak dikenal' using errcode='22023';end if;
 when 'saveDevice' then mid:=hy_private.txt(payload->>'deviceId',80,true);if mid !~ '^[A-Za-z0-9_-]+$' then raise exception 'ID perangkat tidak valid' using errcode='22023';end if;if not exists(select 1 from public.hy_members where school_id=s and id=(payload->>'operatorUid')::uuid and active and role in ('admin','operator')) then raise exception 'UID bukan operator aktif' using errcode='22023';end if;insert into public.hy_devices(school_id,id,name,uid,active) values(s,mid,hy_private.txt(payload->>'name',100,true),(payload->>'operatorUid')::uuid,coalesce((payload->>'active')::boolean,false)) on conflict(school_id,id) do update set name=excluded.name,uid=excluded.uid,active=excluded.active;
 when 'savePortrait' then mid:=payload->>'personId';if not exists(select 1 from public.hy_people where school_id=s and id=mid) then raise exception 'Profil tidak ditemukan' using errcode='22023';end if;q:=payload->>'jpeg';if q is null then delete from public.hy_portraits where school_id=s and id=mid;else if length(q)>136536 or q !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'Foto terlalu besar / format tidak valid' using errcode='22023';end if;b:=decode(q,'base64');if length(b) not between 4 and 102400 or substring(b,1,2)<>decode('ffd8','hex') or substring(b,length(b)-1,2)<>decode('ffd9','hex') then raise exception 'JPEG tidak valid' using errcode='22023';end if;insert into public.hy_portraits values(s,mid,q) on conflict(school_id,id) do update set jpeg=excluded.jpeg;end if;update public.hy_people set "hasPhoto"=(q is not null) where school_id=s and id=mid;
 when 'scanAttendance' then
 q:=payload->>'token';m:=payload->>'mode';eid:=hy_private.txt(payload->>'eventId',80,true);mid:=payload->>'deviceId';d:=local_at::date;
 if coalesce(q,'') !~ '^HY1\.[A-Za-z0-9_-]{32}$' or coalesce(m,'') not in ('in','out') then raise exception 'QR atau mode tidak valid' using errcode='22023';end if;
 select * into dv from public.hy_devices where school_id=s and id=mid and active and uid=u;if not found then raise exception 'Perangkat belum diotorisasi' using errcode='42501';end if;
 select pp.* into p from public.hy_people pp join public.hy_credentials c on c.school_id=pp.school_id and c."personId"=pp.id where pp.school_id=s and c.id=hy_private.digest(q) and c.active and pp.active and pp."cardActive";if not found then raise exception 'Kartu tidak dikenal atau diblokir' using errcode='22023';end if;
 fp:=hy_private.digest(q||'|'||m||'|'||mid);select * into ev from public.hy_events where school_id=s and id=eid;if found then if ev.uid<>u or ev.fingerprint<>fp then raise exception 'ID kejadian bentrok' using errcode='22023';end if;return ev.result||jsonb_build_object('replayed',true);end if;
 cap:=(payload->>'capturedAt')::timestamptz;if cap is not null and (cap>now_at+interval '1 minute' or cap<now_at-interval '24 hours' or (cap at time zone 'Asia/Jakarta')::date<>d) then raise exception 'Scan offline di luar hari ini; perlu koreksi admin' using errcode='22023';end if;
 select * into a from public.hy_attendance where school_id=s and "personId"=p.id and date=d;if a.status in ('Izin','Sakit','Alpa','Dispensasi') then raise exception 'Status administratif sudah tercatat; hubungi admin' using errcode='22023';end if;
 schedule_rule:=hy_private.schedule_rule(s,p.kind,p."className",d);
 if m='in' then if a."inAt" is not null then duplicate_scan:=true;else perform hy_private.schedule_check_scan(schedule_rule,m,tm);st:=hy_private.schedule_late(schedule_rule,tm,sch."lateAfter");insert into public.hy_attendance(school_id,"personId",kind,code,name,"className",year,date,"inTime","inAt","inCapturedAt","inDevice",status) values(s,p.id,p.kind,p.code,p.name,p."className",sch.year,d,tm,now_at,cap,mid,st) returning * into a;end if;
 else if a."inAt" is null then raise exception 'Belum tercatat masuk' using errcode='22023';end if;if a."outAt" is not null then duplicate_scan:=true;else perform hy_private.schedule_check_scan(schedule_rule,m,tm);update public.hy_attendance set "outTime"=tm,"outAt"=now_at,"outCapturedAt"=cap,"outDevice"=mid where school_id=s and id=a.id returning * into a;end if;end if;
 res:=jsonb_build_object('name',p.name,'className',p."className",'kind',p.kind,'status',case when duplicate_scan then 'Sudah tercatat' else a.status end,'time',case when m='in' then a."inTime" else a."outTime" end,'date',d,'duplicate',duplicate_scan);
 if not duplicate_scan then update public.hy_devices set "lastSeen"=now_at,scans=scans+1 where school_id=s and id=mid;
 if sch."waEnabled" and sch."waMode" in (m,'both') and p.kind='student' and p.consent and p.phone<>'' and (select count(*) from public.hy_notifications where school_id=s and date=d)<sch."waDailyLimit" then insert into public.hy_notifications(school_id,"personId","attendanceId",date,time,mode,"consentRevision") values(s,p.id,a.id,d,tm,m,p."consentRevision") on conflict(school_id,"attendanceId",mode) do nothing;end if;end if;
 insert into public.hy_events(school_id,id,uid,fingerprint,result) values(s,eid,u,fp,res);return res;
 when 'correctAttendance' then
 eid:=hy_private.txt(payload->>'eventId',80,true);fp:=hy_private.digest(payload::text);select * into ev from public.hy_events where school_id=s and id=eid;if found then if ev.uid<>u or ev.fingerprint<>fp then raise exception 'ID koreksi bentrok' using errcode='22023';end if;return ev.result;end if;
 mid:=payload->>'personId';d:=(payload->>'date')::date;if d is null or d>local_at::date then raise exception 'Tanggal tidak valid' using errcode='22023';end if;select * into p from public.hy_people where school_id=s and id=mid;if not found then raise exception 'Profil tidak ditemukan' using errcode='22023';end if;select * into a from public.hy_attendance where school_id=s and "personId"=mid and date=d;prev:=case when a.id is null then 'null'::jsonb else jsonb_build_object('status',a.status,'inTime',a."inTime",'outTime',a."outTime") end;old_row:=case when a.id is null then null else to_jsonb(a) end;if prev is distinct from payload->'expected' then raise exception 'Catatan berubah. Muat ulang' using errcode='22023';end if;if a.id is null and (d<>local_at::date or not p.active) then raise exception 'Catatan baru hanya untuk profil aktif hari ini' using errcode='22023';end if;
 st:=payload->>'status';it:=nullif(payload->>'inTime','');ot:=nullif(payload->>'outTime','');if st='Hadir' then if coalesce(it,'') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or (ot is not null and (ot !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or ot<it)) then raise exception 'Jam tidak valid' using errcode='22023';end if;-- Preserve recorded lateness when only the departure time is corrected.
 if a."inAt" is not null and left(a."inTime",5)=it then st:=a.status;else
 schedule_rule:=hy_private.schedule_rule(s,coalesce(a.kind,p.kind),coalesce(a."className",p."className"),d);
 st:=hy_private.schedule_late(schedule_rule,it,sch."lateAfter");end if;elsif coalesce(st,'') not in ('Izin','Sakit','Alpa','Dispensasi') or it is not null or ot is not null then raise exception 'Status tidak valid' using errcode='22023';end if;
 if length(hy_private.txt(payload->>'reason',300,true))<5 then raise exception 'Alasan minimal 5 karakter' using errcode='22023';end if;
 insert into public.hy_attendance(school_id,"personId",kind,code,name,"className",year,date,"inTime","outTime","inAt","outAt",status) values(s,mid,p.kind,p.code,p.name,p."className",sch.year,d,it||':00',ot||':00',(d+it::time) at time zone 'Asia/Jakarta',(d+ot::time) at time zone 'Asia/Jakarta',st) on conflict(school_id,"personId",date) do update set "inTime"=excluded."inTime","outTime"=excluded."outTime","inAt"=excluded."inAt","outAt"=excluded."outAt",status=excluded.status returning * into a;
 update public.hy_notifications set status='skipped',reason='attendance_changed',"updatedAt"=now() where school_id=s and "attendanceId"=a.id and status in ('queued','retry');insert into public.hy_corrections values(s,eid,mid,d,old_row,to_jsonb(a),payload->>'reason',u,now_at);res:='{"ok":true}';insert into public.hy_events(school_id,id,uid,fingerprint,result) values(s,eid,u,fp,res);return res;
 when 'rolloverYear' then
 eid:=hy_private.txt(payload->>'eventId',80,true);fp:=hy_private.digest(payload::text);select * into ev from public.hy_events where school_id=s and id=eid;if found then if ev.uid<>u or ev.fingerprint<>fp then raise exception 'ID migrasi bentrok' using errcode='22023';end if;return ev.result;end if;
 y:=payload->>'to';if payload->>'from' is distinct from sch.year or not coalesce(hy_private.year_ok(y),false) or left(y,4)::int<>left(sch.year,4)::int+1 then raise exception 'Tahun tidak valid' using errcode='22023';end if;if exists(select 1 from public.hy_attendance where school_id=s and date=local_at::date) then raise exception 'Sudah ada absensi hari ini' using errcode='22023';end if;
 if jsonb_typeof(payload->'rows') is distinct from 'array' then raise exception 'Daftar tidak valid' using errcode='22023';end if;select count(*) into n from public.hy_people where school_id=s and kind='student' and active;if n>100 or jsonb_array_length(payload->'rows')<>n or (select count(distinct value->>'personId') from jsonb_array_elements(payload->'rows'))<>n then raise exception 'Daftar siswa tidak lengkap atau melebihi 100' using errcode='22023';end if;
 for r in select value from jsonb_array_elements(payload->'rows') loop select * into p from public.hy_people where school_id=s and id=r->>'personId' and kind='student' and active;if not found or p."className" is distinct from r->>'fromClass' then raise exception 'Profil berubah. Muat ulang' using errcode='22023';end if;if coalesce((r->>'graduate')::boolean,false) then insert into public.hy_enrollment_history values(s,p.id,sch.year,p."className",y,null,'Lulus');update public.hy_people set active=false where school_id=s and id=p.id;else if not exists(select 1 from public.hy_classes where school_id=s and name=r->>'className') then raise exception 'Kelas tujuan belum terdaftar' using errcode='22023';end if;insert into public.hy_enrollment_history values(s,p.id,sch.year,p."className",y,r->>'className','Aktif');update public.hy_people set "className"=r->>'className' where school_id=s and id=p.id;end if;end loop;
 update public.hy_schools set year=y where id=s;insert into public.hy_year_transitions values(s,eid,sch.year,y,n,u,now_at);res:='{"ok":true}';insert into public.hy_events(school_id,id,uid,fingerprint,result) values(s,eid,u,fp,res);return res;
 else raise exception 'Aksi tidak dikenal' using errcode='22023';end case;
 perform hy_private.log(s,action,jsonb_build_object('id',mid));return '{"ok":true}'::jsonb;
end$$;
revoke all on function public.hy_action(text,jsonb) from public,anon,authenticated;
grant execute on function public.hy_action(text,jsonb) to authenticated;
commit;
