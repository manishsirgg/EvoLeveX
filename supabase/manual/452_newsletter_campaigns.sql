begin;
create table public.evo_newsletter_campaigns (
 id uuid primary key default gen_random_uuid(),
 edition_id uuid not null references public.evo_newsletter_editions(id),
 title text not null,
 subject text not null,
 design jsonb not null check(jsonb_typeof(design)='object' and octet_length(design::text)<=500000),
 audience text not null default 'confirmed' check(audience='confirmed'),
 scheduled_at timestamptz,
 status text not null default 'planned' check(status in ('planned','cancelled','dispatching','submitted','needs_review')),
 provider_id text unique,
 created_by uuid not null,
 created_at timestamptz not null default now()
);
create index evo_newsletter_campaigns_due_idx on public.evo_newsletter_campaigns(status,scheduled_at);
create unique index evo_newsletter_campaigns_active_edition_idx on public.evo_newsletter_campaigns(edition_id) where status in ('planned','dispatching','submitted','needs_review');
create table public.evo_newsletter_test_sends (
 id uuid primary key default gen_random_uuid(),
 edition_id uuid not null references public.evo_newsletter_editions(id),
 requested_by uuid not null,
 status text not null default 'claimed' check(status in ('claimed','accepted','needs_review')),
 provider_message_id text,
 created_at timestamptz not null default now()
);
create unique index evo_newsletter_test_send_minute_idx on public.evo_newsletter_test_sends(requested_by,edition_id,(date_trunc('minute',created_at at time zone 'UTC')));
alter table public.evo_newsletter_campaigns enable row level security;
alter table public.evo_newsletter_test_sends enable row level security;
revoke all on public.evo_newsletter_campaigns,public.evo_newsletter_test_sends from public,anon,authenticated;
grant select,insert,update on public.evo_newsletter_campaigns,public.evo_newsletter_test_sends to service_role;
commit;
