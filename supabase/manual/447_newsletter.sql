begin;
create table public.evo_newsletter_subscribers (
 id uuid primary key default gen_random_uuid(),
 email text not null unique check (email = lower(trim(email)) and length(email) between 3 and 254),
 source text not null default 'newsletter' check (source in ('newsletter','homepage','footer')),
 status text not null default 'pending' check (status in ('pending','confirmed','unsubscribed')),
 consent_version text not null default 'v1',
 consent_at timestamptz not null default now()
);
create table public.evo_newsletter_editions (
 id uuid primary key default gen_random_uuid(),
 title text not null check (length(trim(title)) between 1 and 180),
 subject text not null check (length(trim(subject)) between 1 and 180),
 body text not null default '' check (length(body) <= 50000),
 status text not null default 'draft' check (status in ('draft','ready','archived')),
 updated_at timestamptz not null default now(),
 created_at timestamptz not null default now()
);
alter table public.evo_newsletter_subscribers enable row level security;
alter table public.evo_newsletter_editions enable row level security;
revoke all on public.evo_newsletter_subscribers, public.evo_newsletter_editions from public, anon, authenticated;
grant select, insert, update on public.evo_newsletter_subscribers, public.evo_newsletter_editions to service_role;
commit;
