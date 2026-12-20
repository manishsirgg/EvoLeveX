-- Keep review history while allowing a customer to resubmit after rejection.
-- A customer may have only one pending or approved review per product.
alter table public.evo_product_reviews
  drop constraint if exists evo_product_reviews_user_product_unique;

create unique index if not exists evo_product_reviews_one_active_per_customer_product
  on public.evo_product_reviews (product_type, product_id, user_id)
  where status in ('pending', 'approved');
