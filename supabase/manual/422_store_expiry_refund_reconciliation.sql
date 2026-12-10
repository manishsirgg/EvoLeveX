-- Requires 418–421. Do not apply before isolated integration tests.
BEGIN;
CREATE TABLE private.evo_store_retired_live_holds(
 order_id uuid PRIMARY KEY REFERENCES public.orders(id),
 checkout_id uuid NOT NULL UNIQUE REFERENCES public.evo_store_checkouts(id),
 operator_id uuid REFERENCES auth.users(id),
 reason text NOT NULL CHECK(reason IN ('operator_expiry','late_capture')),
 retired_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE private.evo_store_late_captures(
 order_id uuid PRIMARY KEY REFERENCES public.orders(id),
 payment_id uuid NOT NULL UNIQUE REFERENCES public.payments(id),
 provider_payment_id text NOT NULL UNIQUE,
 recorded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.evo_store_retired_live_holds ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.evo_store_late_captures ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.evo_store_retired_live_holds,private.evo_store_late_captures FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.guard_store_live_dispatch_hold_end()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $body$
BEGIN
 IF OLD.status='active' AND NEW.status IN ('released','expired') AND EXISTS(
 SELECT 1 FROM private.evo_store_checkout_order_links l
 JOIN private.evo_store_live_dispatch_claims c ON c.order_id=l.order_id
 WHERE l.checkout_id=OLD.id AND NOT EXISTS(
 SELECT 1 FROM private.evo_store_retired_live_holds r WHERE r.order_id=l.order_id AND r.checkout_id=l.checkout_id)
 ) THEN RAISE EXCEPTION 'EVO_STORE_CHECKOUT_RECONCILIATION_REQUIRED'; END IF;
 RETURN NEW;
END;
$body$;
REVOKE ALL ON FUNCTION private.guard_store_live_dispatch_hold_end() FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.cancel_evo_store_order_on_hold_end()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $body$
DECLARE
  linked_order uuid;
  current_order public.orders%rowtype;
BEGIN
  IF OLD.status IS NOT DISTINCT FROM NEW.status
     OR NEW.status NOT IN ('released', 'expired') THEN
    RETURN NEW;
  END IF;

  SELECT relation.order_id INTO linked_order
  FROM private.evo_store_checkout_order_links relation
  WHERE relation.checkout_id = NEW.id;
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  SELECT * INTO current_order
  FROM public.orders o
  WHERE o.id = linked_order AND o.user_id = NEW.user_id
  FOR UPDATE;
  IF NOT FOUND
     OR current_order.status IS DISTINCT FROM 'pending'
     OR current_order.payment_status IS DISTINCT FROM 'pending'
     OR current_order.checkout_expires_at IS DISTINCT FROM NEW.expires_at THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = 'STORE_ORDER_RECONCILIATION_REQUIRED';
  END IF;

  IF EXISTS(SELECT 1 FROM private.evo_store_retired_live_holds r WHERE r.order_id=linked_order AND r.checkout_id=NEW.id) THEN
    UPDATE public.payments SET status='failed' WHERE order_id=linked_order AND provider='razorpay' AND status='pending' AND provider_payment_id IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'STORE_RETIRE_PAYMENT_CONFLICT'; END IF;
    UPDATE public.orders SET status='cancelled',payment_status='failed',cancelled_at=pg_catalog.now(),checkout_expired_at=pg_catalog.now()
    WHERE id=linked_order AND status='pending' AND payment_status='pending';
    IF NOT FOUND THEN RAISE EXCEPTION 'STORE_RETIRE_ORDER_CONFLICT'; END IF;
    RETURN NEW;
  END IF;

  -- A provider order may already have captured payment outside our visibility.
  -- Do not expire it or release stock without canonical provider reconciliation.
  IF EXISTS (
    SELECT 1 FROM public.payments p
    WHERE p.order_id = linked_order
      AND (p.status IS DISTINCT FROM 'pending'
           OR p.provider_order_id IS NOT NULL
           OR p.provider_payment_id IS NOT NULL)
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = 'STORE_ORDER_PROVIDER_RECONCILIATION_REQUIRED';
  END IF;

  UPDATE public.payments p SET status = 'failed'
  WHERE p.order_id = linked_order AND p.status = 'pending'
    AND p.provider_order_id IS NULL AND p.provider_payment_id IS NULL;

  UPDATE public.orders o
  SET status = 'cancelled', payment_status = 'failed',
      cancelled_at = pg_catalog.now(),
      checkout_expired_at = CASE WHEN NEW.status = 'expired'
        THEN pg_catalog.now() ELSE o.checkout_expired_at END
  WHERE o.id = linked_order AND o.status = 'pending' AND o.payment_status = 'pending';
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = 'STORE_ORDER_RECONCILIATION_REQUIRED';
  END IF;
  RETURN NEW;
END;
$body$;

REVOKE ALL ON FUNCTION private.cancel_evo_store_order_on_hold_end()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION private.retire_bound_store_hold(p_order_id uuid,p_operator_id uuid,p_reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $body$
DECLARE h public.evo_store_checkouts%rowtype; o public.orders%rowtype;
 p public.payments%rowtype; b private.evo_store_live_payment_bindings%rowtype;
 hold_id uuid; variants uuid[]; products uuid[];
BEGIN
 IF p_reason NOT IN ('operator_expiry','late_capture') OR (p_reason='operator_expiry' AND p_operator_id IS NULL)
 THEN RAISE EXCEPTION 'STORE_RETIRE_INVALID'; END IF;
 SELECT checkout_id INTO hold_id FROM private.evo_store_checkout_order_links WHERE order_id=p_order_id;
 SELECT * INTO h FROM public.evo_store_checkouts WHERE id=hold_id FOR UPDATE;
 IF NOT FOUND OR h.status<>'active' OR h.expires_at>pg_catalog.clock_timestamp() THEN RAISE EXCEPTION 'STORE_RETIRE_HOLD_INVALID'; END IF;
 SELECT * INTO o FROM public.orders WHERE id=p_order_id AND user_id=h.user_id FOR UPDATE;
 IF NOT FOUND OR o.status<>'pending' OR o.payment_status<>'pending' OR o.checkout_expires_at IS DISTINCT FROM h.expires_at THEN RAISE EXCEPTION 'STORE_RETIRE_ORDER_INVALID'; END IF;
 SELECT * INTO b FROM private.evo_store_live_payment_bindings WHERE order_id=o.id;
 IF NOT FOUND THEN RAISE EXCEPTION 'STORE_RETIRE_UNBOUND_ATTEMPT'; END IF;
 IF NOT EXISTS(SELECT 1 FROM private.evo_store_provider_order_attempts a WHERE a.attempt_id=b.attempt_id AND a.order_id=o.id AND a.state='correlated' AND a.provider_order_id=b.provider_order_id)
 OR EXISTS(SELECT 1 FROM private.evo_store_test_dispatch_evidence t WHERE t.attempt_id=b.attempt_id) THEN RAISE EXCEPTION 'STORE_RETIRE_BINDING_INVALID'; END IF;
 SELECT * INTO p FROM public.payments WHERE order_id=o.id AND provider='razorpay' FOR UPDATE;
 IF NOT FOUND OR p.status<>'pending' OR p.provider_payment_id IS NOT NULL OR p.provider_order_id IS DISTINCT FROM b.provider_order_id THEN RAISE EXCEPTION 'STORE_RETIRE_PAYMENT_INVALID'; END IF;
 SELECT pg_catalog.array_agg(variant_id),pg_catalog.array_agg(DISTINCT product_id) INTO variants,products FROM public.evo_store_checkout_items WHERE checkout_id=h.id;
 PERFORM private.lock_evo_store_checkout_inventory(variants,products);
 INSERT INTO private.evo_store_retired_live_holds(order_id,checkout_id,operator_id,reason) VALUES(o.id,h.id,p_operator_id,p_reason);
 PERFORM private.finish_evo_store_checkout_hold(h.id,'expired');
END;
$body$;
REVOKE ALL ON FUNCTION private.retire_bound_store_hold(uuid,uuid,text) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.retire_server_store_expired_order(p_order_id uuid,p_operator_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $body$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.user_roles u JOIN public.roles r ON r.id=u.role_id WHERE u.user_id=p_operator_id AND r.code IN ('admin','super_admin'))
 THEN RAISE EXCEPTION 'STORE_RETIRE_OPERATOR_DENIED'; END IF;
 PERFORM private.retire_bound_store_hold(p_order_id,p_operator_id,'operator_expiry');
 RETURN pg_catalog.jsonb_build_object('retired',true);
END;
$body$;
REVOKE ALL ON FUNCTION public.retire_server_store_expired_order(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.retire_server_store_expired_order(uuid,uuid) TO service_role;

CREATE OR REPLACE FUNCTION private.settle_verified_store_capture(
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
 -- Expired live orders are never fulfilled, even if the provider captured.
 IF h.status='active' AND h.expires_at<=pg_catalog.clock_timestamp()
 AND o.status='pending' AND o.payment_status='pending' AND pay.status='pending'
 AND pay.provider_payment_id IS NULL THEN
  PERFORM private.retire_bound_store_hold(o.id,NULL,'late_capture');
  SELECT * INTO h FROM public.evo_store_checkouts WHERE id=h.id;
  SELECT * INTO o FROM public.orders WHERE id=o.id;
  SELECT * INTO pay FROM public.payments WHERE id=pay.id;
 END IF;
 IF h.status='expired' AND o.status='cancelled' AND EXISTS(
 SELECT 1 FROM private.evo_store_retired_live_holds r WHERE r.order_id=o.id) THEN
  IF pay.status='failed' AND pay.provider_payment_id IS NULL AND o.payment_status='failed' THEN
   UPDATE public.payments SET status='paid',provider_payment_id=p_provider_payment_id,paid_at=pg_catalog.now() WHERE id=pay.id;
   UPDATE public.orders SET payment_status='paid' WHERE id=o.id;
   INSERT INTO private.evo_store_late_captures(order_id,payment_id,provider_payment_id) VALUES(o.id,pay.id,p_provider_payment_id);
  ELSIF pay.status NOT IN ('paid','partially_refunded','refunded') OR pay.provider_payment_id IS DISTINCT FROM p_provider_payment_id
   OR NOT EXISTS(SELECT 1 FROM private.evo_store_late_captures l WHERE l.order_id=o.id AND l.payment_id=pay.id AND l.provider_payment_id=p_provider_payment_id)
   THEN RAISE EXCEPTION 'STORE_LATE_CAPTURE_CONFLICT'; END IF;
  RETURN pg_catalog.jsonb_build_object('order_id',o.id,'settled',false,'late_capture',true);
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

-- Late capture is a recorded financial exception, not a confirmed shipment.
CREATE OR REPLACE FUNCTION public.reconcile_server_store_capture_event(p_provider_event_id text,p_payload_sha256 text,p_provider_order_id text,p_provider_payment_id text,p_amount_subunits bigint,p_currency text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $body$
DECLARE e public.payment_webhook_events%rowtype; result jsonb;
BEGIN
 SELECT * INTO e FROM public.payment_webhook_events WHERE provider='razorpay' AND provider_event_id=p_provider_event_id FOR UPDATE;
 IF NOT FOUND OR e.payload_sha256 IS DISTINCT FROM p_payload_sha256 OR e.provider_order_id IS DISTINCT FROM p_provider_order_id
 OR e.provider_payment_id IS DISTINCT FROM p_provider_payment_id OR e.event_type NOT IN ('payment.captured','order.paid')
 OR e.order_id IS NULL OR e.payment_id IS NULL THEN RAISE EXCEPTION 'STORE_CAPTURE_EVENT_INVALID'; END IF;
 IF NOT EXISTS(SELECT 1 FROM private.evo_store_live_payment_bindings b JOIN public.payments p ON p.order_id=b.order_id
 WHERE b.order_id=e.order_id AND b.provider_order_id=p_provider_order_id AND p.id=e.payment_id AND p.provider_order_id=p_provider_order_id)
 THEN RAISE EXCEPTION 'STORE_CAPTURE_EVENT_BINDING_INVALID'; END IF;
 IF e.processing_status='processed' THEN RETURN pg_catalog.jsonb_build_object('processing_status','processed'); END IF;
 IF e.processing_status<>'processing' THEN RAISE EXCEPTION 'STORE_CAPTURE_EVENT_NOT_CLAIMED'; END IF;
 result:=private.settle_verified_store_capture(e.order_id,p_provider_order_id,p_provider_payment_id,p_amount_subunits,p_currency);
 IF result->>'settled' IS DISTINCT FROM 'true' AND result->>'late_capture' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'STORE_CAPTURE_EVENT_UNSETTLED'; END IF;
 UPDATE public.payment_webhook_events SET processing_status='processed',processed_at=pg_catalog.now(),processing_error=NULL,safe_error_code=NULL WHERE id=e.id;
 RETURN pg_catalog.jsonb_build_object('processing_status','processed');
END;
$body$;
REVOKE ALL ON FUNCTION public.reconcile_server_store_capture_event(text,text,text,text,bigint,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reconcile_server_store_capture_event(text,text,text,text,bigint,text) TO service_role;

CREATE FUNCTION public.reconcile_server_store_refund_event(p_provider_event_id text,p_payload_sha256 text,p_provider_refund_id text,p_provider_payment_id text,p_provider_order_id text,p_refund_amount bigint,p_canonical_refunded bigint,p_provider_currency text,p_provider_created_at timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $body$
DECLARE e public.payment_webhook_events%rowtype; h public.evo_store_checkouts%rowtype; o public.orders%rowtype;
 p public.payments%rowtype; existing public.payment_refunds%rowtype; amount numeric; cumulative numeric; scale numeric;
BEGIN
 SELECT * INTO e FROM public.payment_webhook_events WHERE provider='razorpay' AND provider_event_id=p_provider_event_id FOR UPDATE;
 IF NOT FOUND OR e.event_type<>'refund.processed' OR e.payload_sha256 IS DISTINCT FROM p_payload_sha256
 OR e.provider_refund_id IS DISTINCT FROM p_provider_refund_id OR e.provider_payment_id IS DISTINCT FROM p_provider_payment_id
 OR e.order_id IS NULL OR e.payment_id IS NULL THEN RAISE EXCEPTION 'STORE_REFUND_EVENT_INVALID'; END IF;
 SELECT c.* INTO h FROM public.evo_store_checkouts c JOIN private.evo_store_checkout_order_links l ON l.checkout_id=c.id WHERE l.order_id=e.order_id FOR UPDATE OF c;
 IF NOT FOUND THEN RAISE EXCEPTION 'STORE_REFUND_HOLD_INVALID'; END IF;
 SELECT * INTO o FROM public.orders WHERE id=e.order_id AND user_id=h.user_id FOR UPDATE;
 SELECT * INTO p FROM public.payments WHERE id=e.payment_id AND order_id=e.order_id AND provider='razorpay' FOR UPDATE;
 IF NOT FOUND OR o.id IS NULL OR p.provider_payment_id IS DISTINCT FROM p_provider_payment_id OR p.provider_order_id IS DISTINCT FROM p_provider_order_id
 OR p.currency::text IS DISTINCT FROM p_provider_currency OR o.currency IS DISTINCT FROM p.currency OR o.total_amount IS DISTINCT FROM p.amount
 OR NOT EXISTS(SELECT 1 FROM private.evo_store_live_payment_bindings b WHERE b.order_id=o.id AND b.provider_order_id=p_provider_order_id)
 OR p.status NOT IN ('paid','partially_refunded','refunded') OR o.payment_status::text IS DISTINCT FROM p.status::text
 OR NOT (h.status='consumed' OR (h.status='expired' AND EXISTS(SELECT 1 FROM private.evo_store_late_captures l WHERE l.order_id=o.id AND l.payment_id=p.id)))
 THEN RAISE EXCEPTION 'STORE_REFUND_BINDING_INVALID'; END IF;
 IF e.processing_status='processed' THEN RETURN pg_catalog.jsonb_build_object('processing_status','processed'); END IF;
 IF e.processing_status<>'processing' OR p_refund_amount IS NULL OR p_refund_amount<=0 OR p_canonical_refunded IS NULL OR p_provider_created_at IS NULL THEN RAISE EXCEPTION 'STORE_REFUND_INVALID'; END IF;
 scale:=CASE WHEN p_provider_currency='JPY' THEN 1 ELSE 100 END;
 amount:=p_refund_amount::numeric/scale;
 INSERT INTO public.payment_refunds(payment_id,provider,provider_refund_id,amount,currency,status,provider_created_at,processed_at)
 VALUES(p.id,'razorpay',p_provider_refund_id,amount,p_provider_currency,'processed',p_provider_created_at,pg_catalog.now())
 ON CONFLICT(provider,provider_refund_id) DO NOTHING;
 SELECT * INTO existing FROM public.payment_refunds WHERE provider='razorpay' AND provider_refund_id=p_provider_refund_id;
 IF existing.payment_id IS DISTINCT FROM p.id OR existing.amount IS DISTINCT FROM amount OR existing.currency IS DISTINCT FROM p_provider_currency THEN RAISE EXCEPTION 'STORE_REFUND_ID_CONFLICT'; END IF;
 SELECT coalesce(sum(r.amount),0) INTO cumulative FROM public.payment_refunds r WHERE r.payment_id=p.id AND r.status='processed';
 IF cumulative>p.amount OR cumulative*scale>p_canonical_refunded OR cumulative<p.refunded_amount THEN RAISE EXCEPTION 'STORE_REFUND_TOTAL_CONFLICT'; END IF;
 IF cumulative=p.amount THEN
 UPDATE public.payments SET refunded_amount=cumulative,status='refunded',refunded_at=coalesce(refunded_at,pg_catalog.now()) WHERE id=p.id;
 UPDATE public.orders SET payment_status='refunded',status='refunded',refunded_at=coalesce(refunded_at,pg_catalog.now()) WHERE id=o.id;
 ELSE
 UPDATE public.payments SET refunded_amount=cumulative,status='partially_refunded' WHERE id=p.id;
 UPDATE public.orders SET payment_status='partially_refunded' WHERE id=o.id;
 END IF;
 -- Refund is financial only: returned merchandise must be inspected before restocking.
 UPDATE public.payment_webhook_events SET processing_status='processed',processed_at=pg_catalog.now(),processing_error=NULL,safe_error_code=NULL WHERE id=e.id;
 RETURN pg_catalog.jsonb_build_object('processing_status','processed');
END;
$body$;
REVOKE ALL ON FUNCTION public.reconcile_server_store_refund_event(text,text,text,text,text,bigint,bigint,text,timestamptz) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reconcile_server_store_refund_event(text,text,text,text,text,bigint,bigint,text,timestamptz) TO service_role;
COMMIT;
