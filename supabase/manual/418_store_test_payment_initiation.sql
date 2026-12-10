-- REVIEW on isolated database before deployment. Test-mode dispatch only.
BEGIN;
CREATE OR REPLACE FUNCTION private.preflight_server_store_payment(p_order_id uuid,buyer uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $body$
DECLARE
  pending_order public.orders%rowtype;
  hold public.evo_store_checkouts%rowtype;
  snapshot private.evo_store_merchant_order_financial_snapshots%rowtype;
  clearance private.evo_store_global_financial_clearances%rowtype;
  linked_checkout uuid;
  line_total numeric(14,2);
  item_count integer;
BEGIN
  IF buyer IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='28000',MESSAGE='STORE_PAYMENT_AUTH_REQUIRED';
  END IF;
  IF p_order_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STORE_PAYMENT_ORDER_REQUIRED';
  END IF;
  -- Hold-first lock ordering matches Store expiry/release; avoid order/hold inversion.
  SELECT link.checkout_id INTO linked_checkout
  FROM private.evo_store_checkout_order_links link
  JOIN public.evo_store_checkouts h ON h.id=link.checkout_id
  WHERE link.order_id=p_order_id AND h.user_id=buyer;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='STORE_PAYMENT_HOLD_NOT_FOUND';
  END IF;
  SELECT * INTO hold FROM public.evo_store_checkouts h
  WHERE h.id=linked_checkout AND h.user_id=buyer FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='STORE_PAYMENT_HOLD_NOT_FOUND';
  END IF;
  SELECT * INTO pending_order FROM public.orders o
  WHERE o.id=p_order_id AND o.user_id=buyer FOR UPDATE;
  IF NOT FOUND OR pending_order.status <> 'pending'
    OR pending_order.payment_status <> 'pending'
    OR pending_order.checkout_expired_at IS NOT NULL
    OR pending_order.checkout_expires_at IS NULL
    OR pending_order.checkout_expires_at <= pg_catalog.now() THEN
    RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='STORE_PAYMENT_ORDER_UNAVAILABLE';
  END IF;
  IF hold.status <> 'active'
    OR hold.expires_at <= pg_catalog.now()
    OR hold.expires_at IS DISTINCT FROM pending_order.checkout_expires_at
    OR hold.grand_total IS DISTINCT FROM pending_order.total_amount
    OR hold.currency IS DISTINCT FROM pending_order.currency THEN
    RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='STORE_PAYMENT_HOLD_CONFLICT';
  END IF;
  SELECT * INTO snapshot FROM private.evo_store_merchant_order_financial_snapshots s
  WHERE s.order_id=p_order_id AND s.checkout_id=hold.id;
  IF NOT FOUND OR snapshot.payable_total IS DISTINCT FROM pending_order.total_amount
     OR snapshot.currency IS DISTINCT FROM pending_order.currency::text
     OR snapshot.import_duties <> 0 THEN
    RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='STORE_PAYMENT_SNAPSHOT_CONFLICT';
  END IF;
  SELECT * INTO clearance FROM private.evo_store_global_financial_clearances c
  WHERE c.country_code=snapshot.country_code AND c.currency=snapshot.currency
    AND c.enabled AND c.shipping_tax_reviewed AND c.import_duties_reviewed
    AND c.merchant_fulfillment_reviewed AND c.payment_currency_reviewed;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='STORE_PAYMENT_CLEARANCE_REVOKED';
  END IF;
  IF EXISTS (SELECT 1 FROM public.payments payment WHERE payment.order_id=p_order_id) THEN
    RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='STORE_PAYMENT_ALREADY_INITIATED';
  END IF;
  SELECT count(*),coalesce(sum(i.total_price),0) INTO item_count,line_total
  FROM public.order_items i WHERE i.order_id=p_order_id AND i.source='store';
  IF item_count < 1 OR line_total IS DISTINCT FROM pending_order.subtotal
    OR EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=p_order_id
        AND i.source <> 'store') THEN
    RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='STORE_PAYMENT_ITEMS_CONFLICT';
  END IF;
  IF pending_order.total_amount IS NULL OR pending_order.total_amount <= 0
     OR pending_order.total_amount <>
       pending_order.subtotal - pending_order.discount_amount +
       pending_order.shipping_amount + pending_order.tax_amount
     OR snapshot.currency NOT IN ('USD','EUR','GBP','INR','CAD','AUD','NZD','SGD','AED','JPY')
     OR (snapshot.currency='JPY' AND pending_order.total_amount <> pg_catalog.trunc(pending_order.total_amount)) THEN
    RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='STORE_PAYMENT_AMOUNT_INVALID';
  END IF;
  -- Advisory preflight only: caller must still create a payment intent atomically,
  -- generate a Razorpay order, and verify provider capabilities and captures.
  RETURN pg_catalog.jsonb_build_object(
    'order_id',pending_order.id,
    'amount',pending_order.total_amount,
    'currency',snapshot.currency,
    'expires_at',pending_order.checkout_expires_at,
    'payment_ready',false,
    'requires_provider_capability_check',true);
END;
$body$;

REVOKE ALL ON FUNCTION private.preflight_server_store_payment(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;

-- Hold -> order -> intent -> attempt, all in one transaction. No browser grant.
CREATE OR REPLACE FUNCTION public.claim_server_store_test_dispatch(p_order_id uuid,p_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $body$
DECLARE preflight jsonb; c private.evo_store_razorpay_intent_claims%rowtype;
 a private.evo_store_provider_order_attempts%rowtype;
BEGIN
 preflight:=private.preflight_server_store_payment(p_order_id,p_user_id);
 SELECT * INTO c FROM private.evo_store_razorpay_intent_claims
 WHERE order_id=p_order_id AND user_id=p_user_id FOR UPDATE;
 IF NOT FOUND OR c.state<>'reserved' OR c.amount IS DISTINCT FROM (preflight->>'amount')::numeric
 OR c.currency IS DISTINCT FROM preflight->>'currency' THEN
  RAISE EXCEPTION 'STORE_TEST_INTENT_INVALID';
 END IF;
 -- Never reuse existing provider attempts (their provider mode may be unknown).
 IF EXISTS(SELECT 1 FROM private.evo_store_provider_order_attempts WHERE intent_id=c.intent_id) THEN
  RAISE EXCEPTION 'STORE_TEST_DISPATCH_ALREADY_ATTEMPTED';
 END IF;
 PERFORM private.prepare_evo_store_provider_attempt(c.intent_id);
 UPDATE private.evo_store_provider_order_attempts SET state='dispatch_uncertain',updated_at=pg_catalog.now()
 WHERE intent_id=c.intent_id AND state='prepared' AND provider_order_id IS NULL RETURNING * INTO a;
 IF NOT FOUND THEN RAISE EXCEPTION 'STORE_TEST_DISPATCH_NOT_CLAIMED'; END IF;
 RETURN pg_catalog.jsonb_build_object('attempt_id',a.attempt_id,'intent_id',a.intent_id,
 'order_id',a.order_id,'receipt',a.receipt,'amount',a.amount::text,'currency',a.currency);
END;
$body$;
REVOKE ALL ON FUNCTION public.claim_server_store_test_dispatch(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.claim_server_store_test_dispatch(uuid,uuid) TO service_role;

-- Explicitly separate test-mode evidence from the production/operator ledger.
CREATE TABLE IF NOT EXISTS private.evo_store_test_dispatch_evidence (
 attempt_id uuid PRIMARY KEY REFERENCES private.evo_store_provider_order_attempts(attempt_id),
 buyer_id uuid NOT NULL REFERENCES auth.users(id),
 provider_order_id text NOT NULL UNIQUE,
 recorded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.evo_store_test_dispatch_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.evo_store_test_dispatch_evidence FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.record_server_store_test_dispatch(p_order_id uuid,p_user_id uuid,p_attempt_id uuid,p_provider_order_id text,p_receipt text,p_amount numeric,p_currency text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $body$
DECLARE a private.evo_store_provider_order_attempts%rowtype; result jsonb;
BEGIN
 -- Recheck the same owner and fresh hold before correlation. If expiry wins,
 -- leave attempt uncertain; no second provider POST and no payment approved.
 PERFORM private.preflight_server_store_payment(p_order_id,p_user_id);
 IF NOT EXISTS(SELECT 1 FROM private.evo_store_razorpay_intent_claims
 WHERE order_id=p_order_id AND user_id=p_user_id AND state='reserved') THEN
  RAISE EXCEPTION 'STORE_TEST_INTENT_INVALID';
 END IF;
 SELECT * INTO a FROM private.evo_store_provider_order_attempts
 WHERE attempt_id=p_attempt_id AND order_id=p_order_id FOR UPDATE;
 IF NOT FOUND OR a.state<>'dispatch_uncertain' THEN RAISE EXCEPTION 'STORE_TEST_ATTEMPT_INVALID'; END IF;
 result:=private.correlate_evo_store_provider_order(p_attempt_id,p_provider_order_id,p_receipt,p_amount,p_currency);
 INSERT INTO private.evo_store_test_dispatch_evidence(attempt_id,buyer_id,provider_order_id)
 VALUES(p_attempt_id,p_user_id,p_provider_order_id);
 RETURN result;
END;
$body$;
REVOKE ALL ON FUNCTION public.record_server_store_test_dispatch(uuid,uuid,uuid,text,text,numeric,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.record_server_store_test_dispatch(uuid,uuid,uuid,text,text,numeric,text) TO service_role;
COMMIT;
