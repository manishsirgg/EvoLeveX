begin;
alter table public.evo_newsletter_campaigns
 add column provider_list_id bigint,
 add column approved_at timestamptz,
 add column approved_by uuid,
 add column submitted_at timestamptz,
 add column audience_count integer,
 add column review_reason text;
create unique index evo_newsletter_single_dispatch_idx on public.evo_newsletter_campaigns ((true)) where status='dispatching';
commit;
