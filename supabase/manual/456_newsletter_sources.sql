begin;
alter table public.evo_newsletter_subscribers drop constraint evo_newsletter_subscribers_source_check;
alter table public.evo_newsletter_subscribers add constraint evo_newsletter_subscribers_source_check check(source in ('newsletter','homepage','footer','daily','tv','circle','vault','store','sidebar','account'));
alter table public.evo_newsletter_campaigns drop constraint evo_newsletter_campaigns_audience_source_check;
alter table public.evo_newsletter_campaigns add constraint evo_newsletter_campaigns_audience_source_check check(audience_source in ('newsletter','homepage','footer','daily','tv','circle','vault','store','sidebar','account'));
commit;
