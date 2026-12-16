begin;
create table public.evo_newsletter_scheduler_state (
 id integer primary key check(id=1),
 last_started_at timestamptz,
 last_finished_at timestamptz,
 last_result text,
 invocation_id uuid
);
alter table public.evo_newsletter_scheduler_state enable row level security;
revoke all on public.evo_newsletter_scheduler_state from public,anon,authenticated;
grant select,insert,update on public.evo_newsletter_scheduler_state to service_role;
insert into public.evo_newsletter_scheduler_state(id) values(1);
create function public.quarantine_stale_newsletter_workers() returns integer language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 update public.evo_newsletter_campaigns set status='needs_review',review_reason='stale_worker_uncertain',worker_token=null,worker_started_at=null where status='dispatching' and worker_token is not null and worker_started_at<now()-interval '15 minutes';
 get diagnostics n=row_count;
 return n;
end; $$;
revoke all on function public.quarantine_stale_newsletter_workers() from public,anon,authenticated;
grant execute on function public.quarantine_stale_newsletter_workers() to service_role;
commit;
