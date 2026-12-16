begin;
alter table public.evo_newsletter_campaigns add column dispatch_phase text, add column worker_token uuid, add column worker_started_at timestamptz, add column snapshot_count integer;
create table public.evo_newsletter_campaign_recipients(
 campaign_id uuid not null references public.evo_newsletter_campaigns(id) on delete cascade,
 subscriber_id uuid not null references public.evo_newsletter_subscribers(id),
 email text not null,
 state text not null default 'pending' check(state in ('pending','eligible','excluded')),
 primary key(campaign_id,subscriber_id), unique(campaign_id,email)
);
alter table public.evo_newsletter_campaign_recipients enable row level security;
revoke all on public.evo_newsletter_campaign_recipients from public,anon,authenticated;
grant select,insert,update on public.evo_newsletter_campaign_recipients to service_role;
create function public.snapshot_newsletter_audience(p_campaign uuid,p_worker uuid) returns integer language plpgsql security invoker set search_path='' as $$
declare src text; n integer;
begin
 select audience_source into src from public.evo_newsletter_campaigns where id=p_campaign and status='dispatching' and worker_token=p_worker and dispatch_phase='snapshot' for update;
 if not found then raise exception 'invalid campaign claim'; end if;
 if exists(select 1 from public.evo_newsletter_subscribers where provider_suppression_pending) then raise exception 'suppression pending'; end if;
 insert into public.evo_newsletter_campaign_recipients(campaign_id,subscriber_id,email)
 select p_campaign,id,email from public.evo_newsletter_subscribers where status='confirmed' and confirmed_at is not null and (src is null or source=src) order by id limit 501;
 get diagnostics n=row_count;
 if n=0 or n>500 then raise exception 'audience outside rollout boundary'; end if;
 update public.evo_newsletter_campaigns set snapshot_count=n,dispatch_phase='prepare' where id=p_campaign;
 return n;
end; $$;
revoke all on function public.snapshot_newsletter_audience(uuid,uuid) from public,anon,authenticated;
grant execute on function public.snapshot_newsletter_audience(uuid,uuid) to service_role;
commit;
