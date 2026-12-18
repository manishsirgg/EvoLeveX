-- App-wide USD master pricing. The Store uses USD whenever an active master exists.
-- Existing legacy currency-only variants remain purchasable in their explicitly
-- configured currency until an operator sets their USD master price.
-- No catalog prices, historic orders, inventory, or payment records are rewritten.
create or replace function private.resolve_evo_master_price(p_amount numeric,p_base_currency text,p_target_currency text)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare fx numeric; fetched timestamptz; provider text; converted numeric;
begin
 if p_amount is null or p_amount <= 0 or p_amount::text in ('NaN','Infinity','-Infinity')
 or p_base_currency is null or p_target_currency is null
 or p_base_currency not in ('USD','EUR','GBP','INR','CAD','AUD','NZD','SGD','AED','JPY')
 or p_target_currency not in ('USD','EUR','GBP','INR','CAD','AUD','NZD','SGD','AED','JPY') then return null; end if;
 if p_base_currency=p_target_currency then
   fx:=1; provider:='identity'; fetched:=null;
 elsif p_base_currency='USD' then
   select r.rate,r.fetched_at,r.provider into fx,fetched,provider
   from public.currency_exchange_rates r where r.base_currency='USD' and r.quote_currency=p_target_currency;
   if not found or fx is null or fx<=0 or fx::text in ('NaN','Infinity','-Infinity')
   or fetched is null or fetched>pg_catalog.now()+interval '5 minutes'
   or fetched<pg_catalog.now()-interval '72 hours' then return null; end if;
 else return null;
 end if;
 converted:=pg_catalog.round(p_amount*fx,case when p_target_currency='JPY' then 0 else 2 end);
 if converted<=0 or converted>999999999999.99 then return null; end if;
 return pg_catalog.jsonb_build_object('base_amount',p_amount,'base_currency',p_base_currency,
   'amount',converted,'currency',p_target_currency,'rate',fx,'provider',provider,'fetched_at',fetched);
end;
$$;
revoke all on function private.resolve_evo_master_price(numeric,text,text) from public,anon,authenticated;

create or replace function private.resolve_evo_store_variant_price(p_variant_id uuid,p_currency text)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare price record;
begin
 select p.amount,p.currency::text as currency into price from public.evo_store_variant_prices p
 where p.variant_id=p_variant_id and p.is_active and p.currency='USD';
 if found then
   -- A stale/unavailable USD conversion must never fall through to a different price.
   return private.resolve_evo_master_price(price.amount,price.currency,p_currency);
 end if;
 select p.amount,p.currency::text as currency into price from public.evo_store_variant_prices p
 where p.variant_id=p_variant_id and p.is_active and p.currency::text=p_currency;
 if not found then return null; end if;
 return private.resolve_evo_master_price(price.amount,price.currency,p_currency);
end;
$$;
revoke all on function private.resolve_evo_store_variant_price(uuid,text) from public,anon,authenticated;

-- Only publicly visible published physical variants are returned; no draft or
-- private FX data is exposed. Same resolver is used by the reservation transaction.
create or replace function public.get_evo_store_effective_prices(p_variant_ids uuid[],p_currency text)
returns table(variant_id uuid,amount numeric)
language sql stable security definer set search_path='' as $$
 select v.id,(price.snapshot->>'amount')::numeric
 from public.evo_store_variants v
 join public.evo_store_products p on p.id=v.product_id
 join public.evo_store_categories c on c.id=p.category_id
 cross join lateral (select private.resolve_evo_store_variant_price(v.id,p_currency) as snapshot) price
 where price.snapshot is not null and p_variant_ids is not null and pg_catalog.cardinality(p_variant_ids)<=10000
 and p_currency in ('USD','EUR','GBP','INR','CAD','AUD','NZD','SGD','AED','JPY')
 and v.id=any(p_variant_ids) and v.is_active and p.is_active and p.publication_status='published'
 and p.product_mode='physical' and c.is_active
 and (c.parent_id is null or exists(select 1 from public.evo_store_categories parent where parent.id=c.parent_id and parent.is_active));
$$;
revoke all on function public.get_evo_store_effective_prices(uuid[],text) from public,anon,authenticated;
grant execute on function public.get_evo_store_effective_prices(uuid[],text) to anon,authenticated,service_role;

alter table public.evo_store_checkout_items add column if not exists pricing_snapshot jsonb;

CREATE OR REPLACE FUNCTION public.create_evo_store_checkout(p_items jsonb, p_currency text, p_idempotency_key uuid, p_address_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  customer uuid := auth.uid();
  currency_code text := pg_catalog.upper(pg_catalog.btrim(p_currency));
  entry jsonb; variant_uuid uuid; qty integer;
  variants uuid[] := '{}'::uuid[];
  canonical jsonb := '[]'::jsonb;
  fingerprint text;
  existing public.evo_store_checkouts%rowtype;
  active_checkout public.evo_store_checkouts%rowtype;
  address_row public.addresses%rowtype;
  line record;
  snapshots jsonb := '[]'::jsonb;
  subtotal_value numeric := 0;
  checkout_uuid uuid;
  locked_variants uuid[]; snapshot_products uuid[];
begin
  if customer is null then
    raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_AUTH_REQUIRED';
  end if;
  if p_items is null or pg_catalog.jsonb_typeof(p_items) <> 'array' then
    raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_INVALID_ITEM';
  end if;
  if pg_catalog.jsonb_array_length(p_items) = 0 then
    raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_EMPTY';
  end if;
  if pg_catalog.jsonb_array_length(p_items) > 50 then
    raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_TOO_MANY_LINES';
  end if;
  for entry in select value from pg_catalog.jsonb_array_elements(p_items) loop
    if pg_catalog.jsonb_typeof(entry) <> 'object'
      or not (entry ? 'variant_id' and entry ? 'quantity')
      or (entry - 'variant_id' - 'quantity') <> '{}'::jsonb
      or pg_catalog.jsonb_typeof(entry -> 'variant_id') <> 'string'
      or (entry ->> 'variant_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_INVALID_ITEM';
    end if;
    variant_uuid := (entry ->> 'variant_id')::uuid;
    if pg_catalog.jsonb_typeof(entry -> 'quantity') <> 'number' then
      raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_INVALID_QUANTITY';
    end if;
    if (entry ->> 'quantity')::numeric <> pg_catalog.trunc((entry ->> 'quantity')::numeric)
      or (entry ->> 'quantity')::numeric not between 1 and 10 then
      raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_INVALID_QUANTITY';
    end if;
    qty := (entry ->> 'quantity')::numeric::integer;
    if variant_uuid = any(variants) then
      raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_DUPLICATE_VARIANT';
    end if;
    variants := pg_catalog.array_append(variants, variant_uuid);
    canonical := canonical || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('variant_id', variant_uuid, 'quantity', qty));
  end loop;
  if currency_code is null or not private.evo_store_currency_supported(currency_code) then
    raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_CURRENCY_INVALID';
  end if;
  if p_idempotency_key is null then
    raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_IDEMPOTENCY_INVALID';
  end if;
  if p_address_id is null then
    raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_ADDRESS_INVALID';
  end if;
  select pg_catalog.jsonb_agg(value order by (value ->> 'variant_id')::uuid)
    into canonical from pg_catalog.jsonb_array_elements(canonical);
  -- Store canonical JSON itself: deterministic and free of digest collisions.
  fingerprint := pg_catalog.jsonb_build_object('currency', currency_code,
    'address_id', p_address_id, 'items', canonical)::text;
  -- User-wide boundary is stronger than user/key: distinct keys cannot race the
  -- one-active index. Release uses the identical namespace before its header.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('evo_store_checkout:user:' || customer::text, 0));
  select * into existing from public.evo_store_checkouts c
    where c.user_id = customer and c.idempotency_key = p_idempotency_key for update;
  if found then
    if existing.request_fingerprint <> fingerprint then
      raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_IDEMPOTENCY_CONFLICT';
    end if;
    return private.evo_store_checkout_result(existing.id);
  end if;
  select * into active_checkout from public.evo_store_checkouts c
    where c.user_id = customer and c.status = 'active' for update;
  if found and active_checkout.expires_at > pg_catalog.transaction_timestamp() then
    raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_ACTIVE_EXISTS';
  end if;
  select * into address_row from public.addresses a
    where a.id = p_address_id and a.user_id = customer for share;
  if not found or address_row.full_name !~ '[^[:space:]]' or address_row.phone !~ '[^[:space:]]'
    or address_row.address_line1 !~ '[^[:space:]]' or address_row.city !~ '[^[:space:]]'
    or address_row.state !~ '[^[:space:]]' or address_row.postal_code !~ '[^[:space:]]'
    or address_row.country !~ '[^[:space:]]' then
    raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_ADDRESS_INVALID';
  end if;
  select pg_catalog.array_agg(distinct id) into locked_variants from (
    select pg_catalog.unnest(variants) as id
    union select i.variant_id from public.evo_store_checkout_items i where i.checkout_id = active_checkout.id
  ) combined;
  select coalesce(pg_catalog.array_agg(distinct i.product_id), '{}'::uuid[]) into snapshot_products
    from public.evo_store_checkout_items i where i.checkout_id = active_checkout.id;
  perform private.lock_evo_store_checkout_inventory(locked_variants, snapshot_products);
  if active_checkout.id is not null then
    perform private.finish_evo_store_checkout_hold(active_checkout.id, 'expired');
  end if;
  for line in
    select v.id, v.product_id, v.is_active, v.weight_g, v.name as variant_name, v.sku,
      v.size_code, v.color_code, p.name as product_name, p.publication_status, p.product_mode,
      p.is_active as product_active, (price.snapshot->>'amount')::numeric as amount,
      (price.snapshot is not null) as price_active,price.snapshot as pricing_snapshot,
      inventory.variant_id as inventory_id, inventory.quantity_on_hand, inventory.quantity_reserved,
      (request.value ->> 'quantity')::integer as quantity
    from pg_catalog.jsonb_array_elements(canonical) request
    left join public.evo_store_variants v on v.id = (request.value ->> 'variant_id')::uuid
    left join public.evo_store_products p on p.id = v.product_id
    left join lateral (select private.resolve_evo_store_variant_price(v.id,currency_code) as snapshot) price on true
    left join public.evo_store_inventory inventory on inventory.variant_id = v.id
    order by (request.value ->> 'variant_id')::uuid
  loop
    if line.id is null then
      raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_INVALID_VARIANT';
    end if;
    if not line.is_active or not line.product_active or line.publication_status <> 'published'
      or line.product_mode <> 'physical' or line.weight_g is null or line.weight_g <= 0
      or line.inventory_id is null
      or line.product_name !~ '[^[:space:]]' or line.sku !~ '[^[:space:]]' then
      raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_UNAVAILABLE';
    end if;
    if line.amount is null or not line.price_active then
      raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_PRICE_MISSING';
    end if;
    if line.amount <= 0 or line.amount = 'NaN'::numeric
      or (currency_code = 'JPY' and line.amount <> pg_catalog.trunc(line.amount)) then
      raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_PRICE_INVALID';
    end if;
    if private.evo_store_product_readiness_error(line.product_id) is not null then
      raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_UNAVAILABLE';
    end if;
    if line.quantity_on_hand - line.quantity_reserved < line.quantity then
      raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_OUT_OF_STOCK';
    end if;
    subtotal_value := subtotal_value + line.quantity * line.amount;
    snapshots := snapshots || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
      'variant_id', line.id, 'product_id', line.product_id, 'quantity', line.quantity,
      'unit_price', line.amount, 'line_subtotal', line.quantity * line.amount,
      'product_name', line.product_name, 'variant_name', line.variant_name, 'sku', line.sku,
      'size_code', line.size_code, 'color_code', line.color_code,'pricing_snapshot',line.pricing_snapshot));
  end loop;
  if subtotal_value > 999999999999.99 then
    raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_PRICE_INVALID';
  end if;
  insert into public.evo_store_checkouts (
    user_id, idempotency_key, request_fingerprint, status, currency, subtotal, discount_total,
    shipping_total, tax_total, grand_total, address_id, shipping_full_name, shipping_phone,
    shipping_address_line1, shipping_address_line2, shipping_landmark, shipping_city,
    shipping_state, shipping_postal_code, shipping_country, created_at, updated_at, expires_at
  ) values (customer, p_idempotency_key, fingerprint, 'active', currency_code, subtotal_value, 0,
    null, null, null, p_address_id, address_row.full_name, address_row.phone,
    address_row.address_line1, address_row.address_line2, address_row.landmark, address_row.city,
    address_row.state, address_row.postal_code, address_row.country,
    pg_catalog.transaction_timestamp(), pg_catalog.transaction_timestamp(),
    pg_catalog.transaction_timestamp() + interval '30 minutes') returning id into checkout_uuid;
  insert into public.evo_store_checkout_items (
    checkout_id, variant_id, product_id, quantity, currency, unit_price, line_subtotal,
    product_name, variant_name, sku, size_code, color_code,pricing_snapshot
  ) select checkout_uuid, (s ->> 'variant_id')::uuid, (s ->> 'product_id')::uuid,
    (s ->> 'quantity')::integer, currency_code, (s ->> 'unit_price')::numeric,
    (s ->> 'line_subtotal')::numeric, s ->> 'product_name', s ->> 'variant_name',
    s ->> 'sku', s ->> 'size_code', s ->> 'color_code', s->'pricing_snapshot'
    from pg_catalog.jsonb_array_elements(snapshots) s;
  update public.evo_store_inventory inventory
    set quantity_reserved = inventory.quantity_reserved + item.quantity
    from public.evo_store_checkout_items item
    where item.checkout_id = checkout_uuid and inventory.variant_id = item.variant_id;
  return private.evo_store_checkout_result(checkout_uuid);
exception
  when integrity_constraint_violation or data_exception or deadlock_detected or serialization_failure then
    raise exception using errcode = 'P0001', message = 'EVO_STORE_CHECKOUT_STATE_CONFLICT';
end;
$function$
;
CREATE OR REPLACE FUNCTION public.create_pending_evo_store_order(p_checkout_id uuid)
 RETURNS TABLE(order_id uuid, checkout_id uuid, amount numeric, currency text, created boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  buyer uuid := auth.uid();
  hold public.evo_store_checkouts%rowtype;
  linked_id uuid;
  new_order uuid;
  item_count integer;
  computed_subtotal numeric;
BEGIN
  IF buyer IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='28000', MESSAGE='STORE_ORDER_AUTH_REQUIRED';
  END IF;
  IF p_checkout_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='STORE_ORDER_CHECKOUT_REQUIRED';
  END IF;
  -- Same hold row serializes duplicate requests and the expiry/release lifecycle.
  SELECT * INTO hold FROM public.evo_store_checkouts
    WHERE id=p_checkout_id AND user_id=buyer FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE='P0002', MESSAGE='STORE_ORDER_CHECKOUT_UNAVAILABLE';
  END IF;
  SELECT l.order_id INTO linked_id
    FROM private.evo_store_checkout_order_links l WHERE l.checkout_id=hold.id;
  IF FOUND THEN
    IF hold.status <> 'active' OR hold.expires_at <= pg_catalog.now() OR NOT EXISTS (
      SELECT 1 FROM public.orders o WHERE o.id=linked_id AND o.user_id=buyer
        AND o.status='pending' AND o.payment_status='pending'
        AND o.checkout_expires_at > pg_catalog.now()
    ) THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='STORE_ORDER_RECONCILIATION_REQUIRED';
    END IF;
    RETURN QUERY SELECT linked_id, hold.id, hold.grand_total, hold.currency::text, false;
    RETURN;
  END IF;
  IF hold.status <> 'active' OR hold.expires_at <= pg_catalog.now() THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='STORE_ORDER_CHECKOUT_EXPIRED';
  END IF;
  IF hold.subtotal <= 0 OR hold.discount_total <> 0
     OR hold.shipping_total IS NULL OR hold.tax_total IS NULL
     OR hold.grand_total IS NULL OR hold.shipping_total < 0 OR hold.tax_total < 0
     OR hold.grand_total <> hold.subtotal - hold.discount_total + hold.shipping_total + hold.tax_total
     OR hold.grand_total <= 0 THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='STORE_ORDER_TOTALS_NOT_FINAL';
  END IF;
  IF hold.shipping_full_name IS NULL OR hold.shipping_phone IS NULL
     OR hold.shipping_address_line1 IS NULL OR hold.shipping_city IS NULL
     OR hold.shipping_state IS NULL OR hold.shipping_postal_code IS NULL
     OR hold.shipping_country IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='STORE_ORDER_ADDRESS_INVALID';
  END IF;

  SELECT count(*), coalesce(sum(i.line_subtotal),0)
    INTO item_count, computed_subtotal
    FROM public.evo_store_checkout_items i WHERE i.checkout_id=hold.id;
  IF item_count < 1 OR item_count > 50 OR computed_subtotal <> hold.subtotal
     OR EXISTS (
       SELECT 1 FROM public.evo_store_checkout_items i
       WHERE i.checkout_id=hold.id AND (
         i.quantity < 1 OR i.quantity > 10 OR i.unit_price <= 0
         OR i.line_subtotal <> i.quantity*i.unit_price
         OR i.product_name IS NULL OR i.sku IS NULL
       )
     ) THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='STORE_ORDER_ITEMS_INVALID';
  END IF;

  INSERT INTO public.orders (
    user_id,status,payment_status,subtotal,discount_amount,shipping_amount,tax_amount,
    total_amount,currency,address_id,shipping_name,shipping_phone,
    shipping_address_line1,shipping_address_line2,shipping_landmark,
    shipping_city,shipping_state,shipping_postal_code,shipping_country,checkout_expires_at
  ) VALUES (
    buyer,'pending','pending',hold.subtotal,hold.discount_total,hold.shipping_total,hold.tax_total,
    hold.grand_total,hold.currency,hold.address_id,hold.shipping_full_name,hold.shipping_phone,
    hold.shipping_address_line1,hold.shipping_address_line2,hold.shipping_landmark,
    hold.shipping_city,hold.shipping_state,hold.shipping_postal_code,hold.shipping_country,hold.expires_at
  ) RETURNING id INTO new_order;

  INSERT INTO public.order_items (
    order_id,source,store_variant_id,product_name_snapshot,sku_snapshot,
    quantity,unit_price,discount_amount,total_price,metadata
  )
  SELECT new_order,'store',i.variant_id,i.product_name,i.sku,
    i.quantity,i.unit_price,0,i.line_subtotal,
    pg_catalog.jsonb_build_object('checkout_id',hold.id,'pricing',i.pricing_snapshot)
  FROM public.evo_store_checkout_items i WHERE i.checkout_id=hold.id
  ORDER BY i.variant_id;

  INSERT INTO private.evo_store_checkout_order_links(checkout_id,order_id)
    VALUES (hold.id,new_order);
  RETURN QUERY SELECT new_order, hold.id, hold.grand_total, hold.currency::text, true;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.create_server_vault_order(p_vault_product_id uuid, p_requested_currency text, p_user_id uuid)
 RETURNS TABLE(order_id uuid, order_status public.order_status, payment_status public.payment_status, currency text, total_amount numeric, created boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := p_user_id;
  v_requested_currency text := pg_catalog.upper(pg_catalog.btrim(p_requested_currency));
  v_product_name text;
  v_product_kind public.vault_product_kind;
  v_product_mode public.product_mode;
  v_product_price numeric;
  v_product_currency text;
  v_product_is_active boolean;
  v_pricing_snapshot jsonb;
  v_resolved_currency text;
  v_resolved_amount numeric;
  v_order_id uuid;
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'Authentication is required to create an order.';
  end if;
  if p_vault_product_id is null then
    raise exception using errcode = '22023', message = 'A Vault product is required.';
  end if;
  if v_requested_currency is null
    or v_requested_currency = ''
    or v_requested_currency not in ('USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'NZD', 'SGD', 'AED', 'JPY') then
    raise exception using errcode = '22023', message = 'Requested currency is unsupported.';
  end if;

  select product.name, product.kind, product.product_mode, product.price,
    pg_catalog.upper(pg_catalog.btrim(product.currency::text)), product.is_active
  into v_product_name, v_product_kind, v_product_mode, v_product_price,
    v_product_currency, v_product_is_active
  from public.evo_vault_products as product
  where product.id = p_vault_product_id;

  if not found or v_product_is_active is not true then
    raise exception 'This Vault product is unavailable.';
  end if;
  if v_product_kind is distinct from 'book' then
    raise exception 'Only digital books are currently available for checkout.';
  end if;
  if v_product_mode is distinct from 'digital' then
    raise exception 'This product is not eligible for digital checkout.';
  end if;
  if v_product_price is null or v_product_price <= 0 then
    raise exception 'Free products are not supported by paid checkout.';
  end if;

  if not public.evo_vault_book_has_deliverable_pdf(p_vault_product_id) then
    raise exception 'This digital book is not ready for delivery.';
  end if;

  if exists (
    select 1 from public.digital_access as access
    where access.user_id = v_user_id
      and access.vault_product_id = p_vault_product_id
      and access.status = 'active'
      and (access.expires_at is null or access.expires_at > pg_catalog.now())
  ) then
    raise exception 'You already have access to this product.';
  end if;

  v_resolved_currency := v_requested_currency;
  v_pricing_snapshot := private.resolve_evo_master_price(v_product_price,v_product_currency,v_requested_currency);
  v_resolved_amount := (v_pricing_snapshot->>'amount')::numeric;

  if v_resolved_amount is null or v_resolved_amount <= 0 then
    raise exception 'The resolved checkout amount is invalid.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    (('x' || pg_catalog.substr(
      pg_catalog.md5(v_user_id::text || ':' || p_vault_product_id::text), 1, 16
    ))::bit(64)::bigint)
  );

  -- The lock serializes retirement and replacement for this customer/product.
  -- A payment row is failed only while both sides are still genuinely pending.
  with expired as (
    update public.orders as stale
    set status = 'cancelled', payment_status = 'failed',
        checkout_expired_at = pg_catalog.now()
    where stale.user_id = v_user_id
      and stale.status = 'pending' and stale.payment_status = 'pending'
      and stale.checkout_expires_at <= pg_catalog.now()
      and exists (select 1 from public.order_items as stale_item
        where stale_item.order_id = stale.id
          and stale_item.source = 'evo_vault'
          and stale_item.vault_product_id = p_vault_product_id)
    returning stale.id
  )
  update public.payments as stale_payment
  set status = 'failed'
  from expired
  where stale_payment.order_id = expired.id and stale_payment.status = 'pending';

  select candidate.id into v_order_id
  from public.orders as candidate
  where candidate.user_id = v_user_id
    and candidate.status = 'pending'
    and candidate.payment_status = 'pending'
    and candidate.checkout_expires_at > pg_catalog.now()
    and candidate.subtotal = v_resolved_amount
    and candidate.discount_amount = 0
    and candidate.shipping_amount = 0
    and candidate.tax_amount = 0
    and candidate.total_amount = v_resolved_amount
    and candidate.currency::text = v_resolved_currency
    and (select pg_catalog.count(*) from public.order_items as counted_item
      where counted_item.order_id = candidate.id) = 1
    and exists (
      select 1 from public.order_items as matching_item
      where matching_item.order_id = candidate.id
        and matching_item.source = 'evo_vault'
        and matching_item.vault_product_id = p_vault_product_id
        and matching_item.store_variant_id is null
        and matching_item.quantity = 1
        and matching_item.unit_price = v_resolved_amount
        and matching_item.discount_amount = 0
        and matching_item.total_price = v_resolved_amount
    )
  order by candidate.created_at desc, candidate.id desc
  limit 1;

  if v_order_id is not null then
    return query select reusable.id, reusable.status, reusable.payment_status,
      reusable.currency::text, reusable.total_amount, false
    from public.orders as reusable where reusable.id = v_order_id;
    return;
  end if;

  insert into public.orders (
    user_id, coupon_id, status, payment_status, subtotal, discount_amount,
    shipping_amount, tax_amount, total_amount, currency, address_id,
    checkout_expires_at
  ) values (
    v_user_id, null, 'pending', 'pending', v_resolved_amount, 0,
    0, 0, v_resolved_amount, v_resolved_currency, null,
    pg_catalog.now() + interval '30 minutes'
  ) returning id into v_order_id;

  insert into public.order_items (
    order_id, source, vault_product_id, store_variant_id, product_name_snapshot,
    sku_snapshot, quantity, unit_price, discount_amount, total_price, metadata
  ) values (
    v_order_id, 'evo_vault', p_vault_product_id, null, v_product_name,
    null, 1, v_resolved_amount, 0, v_resolved_amount, pg_catalog.jsonb_build_object('pricing',v_pricing_snapshot)
  );

  return query select inserted_order.id, inserted_order.status,
    inserted_order.payment_status, inserted_order.currency::text,
    inserted_order.total_amount, true
  from public.orders as inserted_order where inserted_order.id = v_order_id;
end;
$function$
;

-- Do not rely on privileges from the separately applied server checkout setup.
-- A fresh migration database must enforce the same server-only trust boundary.
REVOKE ALL ON FUNCTION public.create_server_vault_order(uuid,text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.create_server_vault_order(uuid,text,uuid) TO service_role;
