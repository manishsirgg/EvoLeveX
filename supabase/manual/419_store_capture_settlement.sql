-- Draft live settlement contract. Apply only after isolated integration validation.
-- No caller grant; later live provider dispatch must populate live binding explicitly.
BEGIN;
CREATE TABLE private.evo_store_live_payment_bindings (
 order_id uuid PRIMARY KEY REFERENCES public.orders(id),
 attempt_id uuid NOT NULL UNIQUE REFERENCES private.evo_store_provider_order_attempts(attempt_id),
 provider_order_id text NOT NULL UNIQUE CHECK(provider_order_id ~ '^order_[A-Za-z0-9]{8,64}$'),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.evo_store_live_payment_bindings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.evo_store_live_payment_bindings FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION private.settle_verified_store_capture(
 p_order_id uuid,p_provider_order_id text,p_provider_payment_id text,p_amount_subunits bigint,p_currency text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $body$
DECLARE h public.evo_store_checkouts%rowtype; o public.orders%rowtype;
 a private.evo_store_provider_order_attempts%rowtype;
 b private.evo_store_live_payment_bindings%rowtype;
 pay public.payments%rowtype; hold_id uuid; variants uuid[]; products uuid[];
 expected_minor numeric; line_count integer; changed integer;
BEGIN
 IF p_order_id IS NULL OR p_provider_order_id IS NULL OR p_provider_order_id !~ '^order_[A-Za-z0-9]{8,64}$'
 OR p_provider_payment_id IS NULL OR p_provider_payment_id !~ '^pay_[A-Za-z0-9]{8,64}$'
 OR p_amount_subunits IS NULL OR p_amount_subunits<=0 OR p_currency IS NULL THEN
  RAISE EXCEPTION 'STORE_CAPTURE_INVALID';
 END IF;
 SELECT checkout_id INTO hold_id FROM private.evo_store_checkout_order_links WHERE order_id=p_order_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'STORE_CAPTURE_HOLD_MISSING'; END IF;
 SELECT * INTO h FROM public.evo_store_checkouts WHERE id=hold_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'STORE_CAPTURE_HOLD_MISSING'; END IF;
 SELECT * INTO o FROM public.orders WHERE id=p_order_id AND user_id=h.user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'STORE_CAPTURE_ORDER_MISSING'; END IF;
 SELECT * INTO b FROM private.evo_store_live_payment_bindings WHERE order_id=o.id AND provider_order_id=p_provider_order_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'STORE_CAPTURE_LIVE_BINDING_REQUIRED'; END IF;
 SELECT * INTO a FROM private.evo_store_provider_order_attempts WHERE attempt_id=b.attempt_id AND order_id=o.id FOR UPDATE;
 IF NOT FOUND OR a.state<>'correlated' OR a.provider_order_id IS DISTINCT FROM p_provider_order_id
 OR a.amount IS DISTINCT FROM o.total_amount OR a.currency IS DISTINCT FROM o.currency::text
 OR EXISTS(SELECT 1 FROM private.evo_store_test_dispatch_evidence t WHERE t.attempt_id=a.attempt_id)
 THEN RAISE EXCEPTION 'STORE_CAPTURE_BINDING_CONFLICT'; END IF;
 expected_minor:=o.total_amount*CASE WHEN o.currency='JPY' THEN 1 ELSE 100 END;
 IF expected_minor IS DISTINCT FROM p_amount_subunits::numeric OR o.currency::text IS DISTINCT FROM p_currency
 THEN RAISE EXCEPTION 'STORE_CAPTURE_AMOUNT_MISMATCH'; END IF;
 SELECT * INTO pay FROM public.payments WHERE order_id=o.id AND provider='razorpay' FOR UPDATE;
 IF NOT FOUND OR pay.provider_order_id IS DISTINCT FROM p_provider_order_id
 OR pay.amount IS DISTINCT FROM o.total_amount OR pay.currency IS DISTINCT FROM o.currency
 THEN RAISE EXCEPTION 'STORE_CAPTURE_PAYMENT_CONFLICT'; END IF;
 -- Exact duplicate converges without changing stock or payment.
 IF h.status='consumed' AND o.status='confirmed' AND o.payment_status='paid'
 AND pay.status='paid' AND pay.provider_payment_id=p_provider_payment_id THEN
 RETURN pg_catalog.jsonb_build_object('order_id',o.id,'settled',true,'duplicate',true);
 END IF;
 IF h.status<>'active' OR h.expires_at<=pg_catalog.clock_timestamp()
 OR o.checkout_expires_at IS DISTINCT FROM h.expires_at OR o.checkout_expired_at IS NOT NULL
 OR o.status<>'pending' OR o.payment_status<>'pending' OR pay.status<>'pending'
 OR pay.provider_payment_id IS NOT NULL OR h.grand_total IS DISTINCT FROM o.total_amount
 OR h.currency IS DISTINCT FROM o.currency THEN
 RAISE EXCEPTION 'STORE_CAPTURE_RECONCILIATION_REQUIRED';
 END IF;
 -- Validate exact immutable line snapshots, not only aggregate amounts.
 IF EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND i.source IS DISTINCT FROM 'store')
 OR EXISTS(
 (SELECT i.store_variant_id,i.quantity,i.unit_price,i.total_price FROM public.order_items i WHERE i.order_id=o.id
 EXCEPT ALL SELECT i.variant_id,i.quantity,i.unit_price,i.line_subtotal FROM public.evo_store_checkout_items i WHERE i.checkout_id=h.id)
 UNION ALL
 (SELECT i.variant_id,i.quantity,i.unit_price,i.line_subtotal FROM public.evo_store_checkout_items i WHERE i.checkout_id=h.id
 EXCEPT ALL SELECT i.store_variant_id,i.quantity,i.unit_price,i.total_price FROM public.order_items i WHERE i.order_id=o.id)
 ) THEN RAISE EXCEPTION 'STORE_CAPTURE_LINE_CONFLICT'; END IF;
 SELECT count(*),pg_catalog.array_agg(variant_id),pg_catalog.array_agg(DISTINCT product_id)
 INTO line_count,variants,products FROM public.evo_store_checkout_items WHERE checkout_id=h.id;
 IF line_count<1 THEN RAISE EXCEPTION 'STORE_CAPTURE_EMPTY'; END IF;
 PERFORM private.lock_evo_store_checkout_inventory(variants,products);
 IF EXISTS(SELECT 1 FROM public.evo_store_checkout_items i LEFT JOIN public.evo_store_inventory s ON s.variant_id=i.variant_id
 LEFT JOIN public.evo_store_variants v ON v.id=i.variant_id
 WHERE i.checkout_id=h.id AND (s.variant_id IS NULL OR v.product_id IS DISTINCT FROM i.product_id
 OR s.quantity_reserved<i.quantity OR s.quantity_on_hand<i.quantity))
 THEN RAISE EXCEPTION 'STORE_CAPTURE_STOCK_CONFLICT'; END IF;
 IF h.expires_at<=pg_catalog.clock_timestamp() THEN RAISE EXCEPTION 'STORE_CAPTURE_RECONCILIATION_REQUIRED'; END IF;
 UPDATE public.evo_store_inventory s SET quantity_on_hand=s.quantity_on_hand-i.quantity,
 quantity_reserved=s.quantity_reserved-i.quantity FROM public.evo_store_checkout_items i
 WHERE i.checkout_id=h.id AND s.variant_id=i.variant_id;
 GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>line_count THEN RAISE EXCEPTION 'STORE_CAPTURE_STOCK_CONFLICT'; END IF;
 INSERT INTO public.evo_store_inventory_movements(variant_id,quantity_change,reason,reference_type,reference_id)
 SELECT variant_id,-quantity,'sale','order',o.id FROM public.evo_store_checkout_items WHERE checkout_id=h.id;
 UPDATE public.evo_store_checkouts SET status='consumed',consumed_at=pg_catalog.now() WHERE id=h.id;
 UPDATE public.payments SET status='paid',provider_payment_id=p_provider_payment_id,paid_at=pg_catalog.now() WHERE id=pay.id;
 UPDATE public.orders SET status='confirmed',payment_status='paid',confirmed_at=pg_catalog.now() WHERE id=o.id;
 RETURN pg_catalog.jsonb_build_object('order_id',o.id,'settled',true,'duplicate',false);
END;
$body$;
REVOKE ALL ON FUNCTION private.settle_verified_store_capture(uuid,text,text,bigint,text) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
