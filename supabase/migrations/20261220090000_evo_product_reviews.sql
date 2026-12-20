create type public.evo_product_review_status as enum ('pending', 'approved', 'rejected');

create table public.evo_product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_type text not null check (product_type in ('vault', 'store')),
  product_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  body text not null check (char_length(btrim(body)) between 10 and 3000),
  status public.evo_product_review_status not null default 'pending',
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint evo_product_reviews_user_product_unique unique (product_type, product_id, user_id),
  constraint evo_product_reviews_review_state_check check (
    (status = 'pending' and reviewed_by is null and reviewed_at is null)
    or (status <> 'pending' and reviewed_by is not null and reviewed_at is not null)
  )
);

create index evo_product_reviews_public_idx
  on public.evo_product_reviews (product_type, product_id, created_at desc)
  where status = 'approved';
create index evo_product_reviews_moderation_idx
  on public.evo_product_reviews (status, created_at asc);

create or replace function private.validate_evo_product_review_product()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.product_type = 'vault' then
    if not exists (select 1 from public.evo_vault_products p where p.id = new.product_id and p.is_active and p.kind = 'book') then
      raise exception 'Review product is unavailable';
    end if;
  elsif new.product_type = 'store' then
    if not exists (select 1 from public.evo_store_products p where p.id = new.product_id and p.publication_status = 'published' and p.is_active) then
      raise exception 'Review product is unavailable';
    end if;
  else
    raise exception 'Unsupported review product type';
  end if;
  return new;
end;
$$;

create trigger evo_product_reviews_validate_product
before insert or update of product_type, product_id on public.evo_product_reviews
for each row execute function private.validate_evo_product_review_product();

create trigger evo_product_reviews_updated_at
before update on public.evo_product_reviews
for each row execute function public.set_updated_at();

alter table public.evo_product_reviews enable row level security;
revoke all on public.evo_product_reviews from anon, authenticated;
grant select on public.evo_product_reviews to anon, authenticated;
grant insert on public.evo_product_reviews to authenticated;
grant update on public.evo_product_reviews to authenticated;

create policy evo_product_reviews_public_read_approved
on public.evo_product_reviews for select to anon, authenticated
using (status = 'approved');

create policy evo_product_reviews_customer_insert_pending
on public.evo_product_reviews for insert to authenticated
with check (auth.uid() = user_id and status = 'pending' and reviewed_by is null and reviewed_at is null);

create policy evo_product_reviews_admin_read_all
on public.evo_product_reviews for select to authenticated
using (
  exists (
    select 1 from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = auth.uid() and r.code in ('admin', 'super_admin')
  )
);

create policy evo_product_reviews_admin_update
on public.evo_product_reviews for update to authenticated
using (
  exists (
    select 1 from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = auth.uid() and r.code in ('admin', 'super_admin')
  )
)
with check (
  exists (
    select 1 from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = auth.uid() and r.code in ('admin', 'super_admin')
  )
);
