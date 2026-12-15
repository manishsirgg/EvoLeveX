begin;
alter table public.evo_newsletter_subscribers add column provider_suppressed_at timestamptz, add column provider_suppression_reason text check(provider_suppression_reason in ('unsubscribe','hard_bounce','spam'));
create table public.evo_newsletter_provider_events (
 event_key text primary key check(event_key ~ '^[a-f0-9]{64}$'),
 campaign_id uuid not null references public.evo_newsletter_campaigns(id),
 subscriber_id uuid references public.evo_newsletter_subscribers(id) on delete set null,
 event_type text not null check(event_type in ('unsubscribe','hard_bounce','spam','soft_bounce','delivered','opened','click')),
 occurred_at timestamptz not null,
 received_at timestamptz not null default now()
);
create index evo_newsletter_provider_events_campaign_idx on public.evo_newsletter_provider_events(campaign_id,event_type);
alter table public.evo_newsletter_provider_events enable row level security;
revoke all on public.evo_newsletter_provider_events from public,anon,authenticated;
grant select,insert on public.evo_newsletter_provider_events to service_role;
create function public.record_newsletter_provider_event(p_key text,p_campaign text,p_email text,p_event text,p_at timestamptz) returns text language plpgsql security invoker set search_path='' as $$
declare cid uuid; sid uuid; inserted integer;
begin
 select id into cid from public.evo_newsletter_campaigns where provider_id=p_campaign;
 if cid is null then return 'ignored'; end if;
 select id into sid from public.evo_newsletter_subscribers where email=p_email for update;
 insert into public.evo_newsletter_provider_events(event_key,campaign_id,subscriber_id,event_type,occurred_at) values(p_key,cid,sid,p_event,p_at) on conflict(event_key) do nothing;
 get diagnostics inserted=row_count;
 if inserted=0 then return 'duplicate'; end if;
 if sid is not null and p_event in ('unsubscribe','hard_bounce','spam') then
 update public.evo_newsletter_subscribers set status='unsubscribed',unsubscribed_at=coalesce(unsubscribed_at,now()),confirmation_hash=null,confirmation_expires_at=null,provider_suppressed_at=greatest(provider_suppressed_at,p_at),provider_suppression_reason=p_event,provider_suppression_pending=true where id=sid;
 end if;
 return 'recorded';
end; $$;
revoke all on function public.record_newsletter_provider_event(text,text,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.record_newsletter_provider_event(text,text,text,text,timestamptz) to service_role;
commit;