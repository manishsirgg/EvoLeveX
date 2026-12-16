begin;
create or replace function public.inspect_evo_store_product_readiness(p_product_id uuid)
returns table(code text, scope text, variant_id uuid, message_key text)
language plpgsql stable security invoker set search_path = ''
as $$
declare
  p public.evo_store_products%rowtype;
begin
  if auth.uid() is null or not private.is_staff() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  select * into p from public.evo_store_products where id = p_product_id;
  if not found then
    return query select 'EVO_STORE_READY_PRODUCT_NOT_FOUND'::text, 'product'::text, null::uuid, 'EVO_STORE_READY_PRODUCT_NOT_FOUND'::text;
    return;
  end if;
  return query
  select q.c, 'product'::text, null::uuid, q.c from (values
    ('EVO_STORE_READY_PHYSICAL_REQUIRED', p.product_mode <> 'physical'::public.product_mode),
    ('EVO_STORE_READY_ACTIVE_CATEGORY_REQUIRED', not exists (select 1 from public.evo_store_categories c where c.id=p.category_id and c.is_active)),
    ('EVO_STORE_READY_IMAGE_REQUIRED', not exists (select 1 from public.evo_store_product_images i where i.product_id=p_product_id and i.is_active)),
    ('EVO_STORE_READY_PRIMARY_IMAGE_REQUIRED', (select count(*) from public.evo_store_product_images i where i.product_id=p_product_id and i.is_active and i.is_primary) <> 1),
    ('EVO_STORE_READY_ACTIVE_VARIANT_REQUIRED', not exists (select 1 from public.evo_store_variants v where v.product_id=p_product_id and v.is_active))
  ) q(c,failed) where q.failed;
  return query
  select q.c, 'variant'::text, v.id, q.c
  from public.evo_store_variants v
  cross join lateral (values
    ('EVO_STORE_READY_VARIANT_WEIGHT_REQUIRED', v.weight_g is null or v.weight_g <= 0),
    ('EVO_STORE_READY_VARIANT_INVENTORY_REQUIRED', not exists (select 1 from public.evo_store_inventory i where i.variant_id=v.id)),
    ('EVO_STORE_READY_VARIANT_PRICE_REQUIRED', not exists (select 1 from public.evo_store_variant_prices pr where pr.variant_id=v.id and pr.is_active and pr.amount > 0))
  ) q(c,failed)
  where v.product_id=p_product_id and v.is_active and q.failed;
end;
$$;
revoke all on function public.inspect_evo_store_product_readiness(uuid) from public, anon;
grant execute on function public.inspect_evo_store_product_readiness(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
