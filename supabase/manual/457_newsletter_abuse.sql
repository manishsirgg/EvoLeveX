begin;
create table public.evo_newsletter_request_limits (
 bucket timestamptz not null,
 scope text not null check(scope in ('global','ip')),
 fingerprint text not null,
 attempts integer not null default 0,
 primary key(bucket,scope,fingerprint)
);
alter table public.evo_newsletter_request_limits enable row level security;
revoke all on public.evo_newsletter_request_limits from public,anon,authenticated;
grant select,insert,update,delete on public.evo_newsletter_request_limits to service_role;
create function public.claim_newsletter_request(p_fingerprint text) returns boolean
language plpgsql security invoker set search_path='' as $$
declare slot timestamptz := date_trunc('hour',now()); n integer;
begin
 if p_fingerprint is null or p_fingerprint !~ '^[a-f0-9]{64}$' then return false; end if;
 insert into public.evo_newsletter_request_limits(bucket,scope,fingerprint,attempts) values(slot,'ip',p_fingerprint,1)
 on conflict(bucket,scope,fingerprint) do update set attempts=least(public.evo_newsletter_request_limits.attempts+1,11) returning attempts into n;
 if n>10 then return false; end if;
 insert into public.evo_newsletter_request_limits(bucket,scope,fingerprint,attempts) values(slot,'global','all',1)
 on conflict(bucket,scope,fingerprint) do update set attempts=least(public.evo_newsletter_request_limits.attempts+1,201) returning attempts into n;
 return n<=200;
end; $$;
revoke all on function public.claim_newsletter_request(text) from public,anon,authenticated;
grant execute on function public.claim_newsletter_request(text) to service_role;
commit;
