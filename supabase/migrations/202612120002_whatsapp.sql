-- Optional official WhatsApp integration. Requires core schema and configured Edge Function.
begin;
create unique index hy_notification_global_id on public.hy_notifications(id);
create index hy_notification_provider on public.hy_notifications("providerId") where "providerId" is not null;
alter table public.hy_notifications add column "retryAt" timestamptz;
-- one worker claim = one attempt. Expired/ambiguous attempts are never silently retried.
create function public.hy_wa_claim(target_school text) returns jsonb language plpgsql security definer set search_path='' as $$
declare n public.hy_notifications; p public.hy_people; s public.hy_schools; a public.hy_attendance; t timestamptz:=clock_timestamp();begin
 select * into s from public.hy_schools where id=target_school for update;if not found then return null;end if;
 update public.hy_notifications set status='unknown',reason='interrupted_send',"updatedAt"=t where school_id=target_school and status='sending' and "updatedAt"<t-interval '5 minutes';
 update public.hy_notifications set status='skipped',reason='expired_or_legacy',"updatedAt"=t where school_id=target_school and status in ('queued','retry') and "createdAt"<t-interval '30 minutes';
 select * into n from public.hy_notifications where school_id=target_school and status in ('queued','retry') and ("retryAt" is null or "retryAt"<=t) order by "createdAt" limit 1 for update skip locked;if not found then return null;end if;
 select * into p from public.hy_people where school_id=target_school and id=n."personId";select * into a from public.hy_attendance where school_id=target_school and id=n."attendanceId";
 if not s."waEnabled" or s."waMode" not in (n.mode,'both') or not coalesce(p.active,false) or not coalesce(p.consent,false) or p.phone='' or p."consentRevision" is distinct from n."consentRevision" or (case when n.mode='in' then a."inTime" else a."outTime" end) is distinct from n.time or a.status not in ('Hadir','Terlambat') then update public.hy_notifications set status='skipped',reason='consent_or_recipient_changed',"updatedAt"=t where id=n.id;return null;end if;
 if n.attempt>=3 then update public.hy_notifications set status='failed',reason='attempt_limit',"updatedAt"=t where id=n.id;return null;end if;
 update public.hy_notifications set status='sending',attempt=attempt+1,"updatedAt"=t where id=n.id returning * into n;
 return jsonb_build_object('id',n.id,'attempt',n.attempt,'phone',p.phone,'name',a.name,'school',s.name,'date',n.date,'time',n.time,'mode',n.mode);
end$$;
create function public.hy_wa_result(nid text,attempt_no int,next_status text,provider_id text default null) returns void language plpgsql security definer set search_path='' as $$begin
 if next_status not in ('accepted','retry','failed','unknown') then raise exception 'Status tidak valid';end if;
 update public.hy_notifications set status=next_status,"providerId"=coalesce(provider_id,"providerId"),"retryAt"=case when next_status='retry' then now()+make_interval(secs=>60*attempt_no) else null end,"updatedAt"=now() where id=nid and attempt=attempt_no and status='sending';end$$;
create function public.hy_wa_webhook(nid text,attempt_no int,provider_id text,next_status text) returns void language plpgsql security definer set search_path='' as $$declare n public.hy_notifications;begin
 if next_status not in ('sent','delivered','read','failed') or coalesce(provider_id,'')='' then return;end if;
 if nid is not null then select * into n from public.hy_notifications where id=nid and attempt=attempt_no for update;else select * into n from public.hy_notifications where "providerId"=provider_id for update;end if;
 if not found or n.status in ('queued','retry','skipped') or (n."providerId" is not null and n."providerId"<>provider_id) then return;end if;
 if n.status='read' or (n.status='delivered' and next_status in ('sent','failed')) or (n.status='failed' and next_status='sent') then return;end if;
 update public.hy_notifications set status=next_status,"providerId"=provider_id,"updatedAt"=now() where id=n.id;
end$$;
revoke all on function public.hy_wa_claim(text), public.hy_wa_result(text,int,text,text), public.hy_wa_webhook(text,int,text,text) from public,anon,authenticated;
grant execute on function public.hy_wa_claim(text),public.hy_wa_result(text,int,text,text),public.hy_wa_webhook(text,int,text,text) to service_role;
commit;
