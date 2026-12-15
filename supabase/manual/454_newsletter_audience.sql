begin;
alter table public.evo_newsletter_campaigns add column audience_source text check(audience_source in ('newsletter','homepage','footer')), add column provider_stats jsonb, add column stats_synced_at timestamptz;
alter table public.evo_newsletter_subscribers add column provider_suppression_pending boolean not null default false;
commit;