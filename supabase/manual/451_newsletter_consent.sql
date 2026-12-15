begin;
alter table public.evo_newsletter_subscribers add column confirmation_hash text unique, add column confirmation_expires_at timestamptz, add column confirmation_requested_at timestamptz, add column confirmed_at timestamptz, add column unsubscribed_at timestamptz, add column unsubscribe_hash text unique;
create table public.evo_newsletter_send_limits (bucket timestamptz primary key, attempts integer not null default 0);
alter table public.evo_newsletter_send_limits enable row level security;
revoke all on public.evo_newsletter_send_limits from public,anon,authenticated;
grant select,insert,update,delete on public.evo_newsletter_send_limits to service_role;
create function public.claim_newsletter_confirmation(p_email text,p_source text,p_hash text,p_unsubscribe text) returns boolean language plpgsql security invoker set search_path='' as $$
declare n integer; affected integer;
begin
 insert into public.evo_newsletter_send_limits(bucket,attempts) values(date_trunc('hour',now()),1)
 on conflict(bucket) do update set attempts=public.evo_newsletter_send_limits.attempts+1 returning attempts into n;
 if n>50 then return false; end if;
 insert into public.evo_newsletter_subscribers(email,source,status,consent_version,confirmation_hash,confirmation_expires_at,confirmation_requested_at,unsubscribe_hash)
 values(p_email,p_source,'pending','v2',p_hash,now()+interval '24 hours',now(),p_unsubscribe)
 on conflict(email) do update set status='pending',source=excluded.source,consent_version='v2',consent_at=now(),confirmation_hash=p_hash,confirmation_expires_at=now()+interval '24 hours',confirmation_requested_at=now(),unsubscribe_hash=p_unsubscribe
 where public.evo_newsletter_subscribers.status in ('pending','unsubscribed') and (public.evo_newsletter_subscribers.confirmation_requested_at is null or public.evo_newsletter_subscribers.confirmation_requested_at<now()-interval '15 minutes');
 get diagnostics affected=row_count;
 return affected=1;
end; $$;
revoke all on function public.claim_newsletter_confirmation(text,text,text,text) from public,anon,authenticated;
grant execute on function public.claim_newsletter_confirmation(text,text,text,text) to service_role;
commit;