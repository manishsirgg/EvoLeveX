begin;
create table public.evo_newsletter_revisions (
 id uuid primary key default gen_random_uuid(),
 edition_id uuid not null references public.evo_newsletter_editions(id) on delete cascade,
 snapshot jsonb not null,
 created_at timestamptz not null default now()
);
create index evo_newsletter_revisions_edition_idx on public.evo_newsletter_revisions(edition_id,created_at desc);
alter table public.evo_newsletter_revisions enable row level security;
revoke all on public.evo_newsletter_revisions from public,anon,authenticated;
grant select,insert on public.evo_newsletter_revisions to service_role;
create function public.capture_evo_newsletter_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 insert into public.evo_newsletter_revisions(edition_id,snapshot) values(new.id,to_jsonb(new));
 return new;
end; $$;
revoke all on function public.capture_evo_newsletter_revision() from public,anon,authenticated;
grant execute on function public.capture_evo_newsletter_revision() to service_role;
create trigger evo_newsletter_revision_capture after insert or update on public.evo_newsletter_editions for each row execute function public.capture_evo_newsletter_revision();
insert into public.evo_newsletter_revisions(edition_id,snapshot) select id,to_jsonb(e) from public.evo_newsletter_editions e;
create table public.evo_newsletter_templates (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 100),
 design jsonb not null check(jsonb_typeof(design)='object' and octet_length(design::text)<=500000),
 created_at timestamptz not null default now()
);
alter table public.evo_newsletter_templates enable row level security;
revoke all on public.evo_newsletter_templates from public,anon,authenticated;
grant select,insert,delete on public.evo_newsletter_templates to service_role;
commit;