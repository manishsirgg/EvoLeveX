begin;
alter table public.evo_newsletter_editions add column if not exists design jsonb;
alter table public.evo_newsletter_editions add constraint evo_newsletter_design_size check (design is null or (jsonb_typeof(design)='object' and octet_length(design::text)<=500000));
commit;
