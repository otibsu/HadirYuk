-- HadirYuk 0.5.1. Apply once after the existing migrations.
-- Additive and rerunnable: no changes to school membership, QR, attendance or Auth.
begin;

alter table public.hy_schools
 add column if not exists branding jsonb not null default '{}'::jsonb,
 add column if not exists branding_revision integer not null default 0;

-- Uses the existing school authorization/transaction lock, including an active global administrator.
-- Do NOT grant UPDATE on hy_schools to the client.
create or replace function public.hy_save_school_branding(p_school text,p_revision integer,p_design jsonb)
returns jsonb
language plpgsql security definer set search_path=''
as $$
declare
 sch public.hy_schools;
 v_style text; v_accent text; v_logo text; v_columns integer; v_gap integer;
 v_bytes bytea; v_width integer; v_height integer;
 v_design jsonb;
begin
 if auth.uid() is null then
  raise exception 'Login diperlukan' using errcode='42501';
 end if;
 sch:=hy_private.lock_school(p_school,array['admin']);
 if p_revision is null or p_revision<>sch.branding_revision then
  raise exception 'Desain sekolah sudah berubah. Muat ulang desain terbaru sebelum menyimpan.' using errcode='40001';
 end if;
 if jsonb_typeof(p_design) is distinct from 'object' or octet_length(p_design::text)>85000 then
  raise exception 'Data desain tidak valid atau terlalu besar' using errcode='22023';
 end if;
 v_style:=p_design->>'style'; v_accent:=p_design->>'accent';
 if v_style is null or v_style not in ('modern','ceria','formal')
 or v_accent is null or v_accent !~ '^#[0-9A-Fa-f]{6}$'
 or jsonb_typeof(p_design->'columns') is distinct from 'number'
 or coalesce(p_design->>'columns','') !~ '^[23]$'
 or jsonb_typeof(p_design->'gap') is distinct from 'number'
 or coalesce(p_design->>'gap','') !~ '^[2-8]$'
 or jsonb_typeof(p_design->'showPhoto') is distinct from 'boolean'
 or jsonb_typeof(p_design->'showClass') is distinct from 'boolean' then
  raise exception 'Pilihan desain, ukuran, warna atau tampilan tidak valid' using errcode='22023';
 end if;
 v_columns:=(p_design->>'columns')::integer;
 v_gap:=(p_design->>'gap')::integer;
 if p_design->'logo' is not null and p_design->'logo'<>'null'::jsonb then
  if jsonb_typeof(p_design->'logo') is distinct from 'string' then
   raise exception 'Format logo tidak valid' using errcode='22023';
  end if;
  v_logo:=p_design->>'logo';
  if length(v_logo)>80000 or length(v_logo)%4<>0 or v_logo !~ '^[A-Za-z0-9+/]+={0,2}$' then
   raise exception 'Logo terlalu besar atau bukan PNG base64' using errcode='22023';
  end if;
  begin
   v_bytes:=decode(v_logo,'base64');
  exception when others then
   raise exception 'Logo tidak dapat didekode' using errcode='22023';
  end;
  if length(v_bytes) not between 45 and 60000 or replace(encode(v_bytes,'base64'),E'\n','')<>v_logo
    or substring(v_bytes,1,8)<>decode('89504e470d0a1a0a','hex')
    or substring(v_bytes,9,8)<>decode('0000000d49484452','hex')
    or substring(v_bytes,length(v_bytes)-11,12)<>decode('0000000049454e44ae426082','hex') then
   raise exception 'Struktur PNG logo tidak valid' using errcode='22023';
  end if;
  -- Only the small square dimensions created by the browser are accepted.
  if substring(v_bytes,17,3)<>decode('000000','hex') or substring(v_bytes,21,3)<>decode('000000','hex') then
   raise exception 'Dimensi logo tidak valid' using errcode='22023';
  end if;
  v_width:=get_byte(v_bytes,19); v_height:=get_byte(v_bytes,23);
  if v_width<>v_height or v_width not in (96,128,160,192) then
   raise exception 'Gunakan logo persegi yang dikompresi oleh aplikasi' using errcode='22023';
  end if;
 end if;
 v_design:=jsonb_build_object('style',v_style,'accent',lower(v_accent),'logo',v_logo,
   'columns',v_columns,'gap',v_gap,'showPhoto',(p_design->>'showPhoto')::boolean,
   'showClass',(p_design->>'showClass')::boolean);
 update public.hy_schools
 set branding=v_design,branding_revision=branding_revision+1
 where id=p_school
 returning * into sch;
 perform hy_private.log(p_school,'school.branding.update',
   jsonb_build_object('revision',sch.branding_revision,'style',v_style,'hasLogo',v_logo is not null));
 return jsonb_build_object('branding',sch.branding,'branding_revision',sch.branding_revision);
end
$$;
revoke all on function public.hy_save_school_branding(text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.hy_save_school_branding(text,integer,jsonb) to authenticated;
commit;
