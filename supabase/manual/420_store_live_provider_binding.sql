-- Requires validated 418 and 419 scripts. Do not execute in production yet.
BEGIN;
CREATE TABLE private.evo_store_live_dispatch_claims (
 attempt_id uuid PRIMARY KEY REFERENCES private.evo_store_provider_order_attempts(attempt_id),
 order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id),
 buyer_id uuid NOT NULL REFERENCES auth.users(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.evo_store_live_dispatch_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.evo_store_live_dispatch_claims FROM PUBLIC,anon,authenticated,service_role;

-- A hold cannot end after live dispatch has been claimed until reconciliation.
-- BEFORE trigger rolls back any earlier stock release within the same transaction.
CREATE FUNCTION private.guard_store_live_dispatch_hold_end()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $body$
BEGIN
 IF OLD.status='active' AND NEW.status IN ('released','expired') AND EXISTS(
 SELECT 1 FROM private.evo_store_checkout_order_links l
 JOIN private.evo_store_live_dispatch_claims c ON c.order_id=l.order_id
 WHERE l.checkout_id=OLD.id
 ) THEN RAISE EXCEPTION 'STORE_LIVE_DISPATCH_RECONCILIATION_REQUIRED'; END IF;
 RETURN NEW;
END;
$body$;
REVOKE ALL ON FUNCTION private.guard_store_live_dispatch_hold_end() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER store_live_dispatch_hold_end BEFORE UPDATE OF status ON public.evo_store_checkouts
FOR EACH ROW EXECUTE FUNCTION private.guard_store_live_dispatch_hold_end();

CREATE OR REPLACE FUNCTION public.claim_server_store_live_dispatch(p_order_id uuid,p_user_id uuid)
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
  RAISE EXCEPTION 'STORE_LIVE_INTENT_INVALID';
 END IF;
 -- Never reuse existing provider attempts (their provider mode may be unknown).
 IF EXISTS(SELECT 1 FROM private.evo_store_provider_order_attempts WHERE intent_id=c.intent_id) THEN
  RAISE EXCEPTION 'STORE_LIVE_DISPATCH_ALREADY_ATTEMPTED';
 END IF;
 PERFORM private.prepare_evo_store_provider_attempt(c.intent_id);
 UPDATE private.evo_store_provider_order_attempts SET state='dispatch_uncertain',updated_at=pg_catalog.now()
 WHERE intent_id=c.intent_id AND state='prepared' AND provider_order_id IS NULL RETURNING * INTO a;
 IF NOT FOUND THEN RAISE EXCEPTION 'STORE_LIVE_DISPATCH_NOT_CLAIMED'; END IF;
 INSERT INTO private.evo_store_live_dispatch_claims(attempt_id,order_id,buyer_id) VALUES(a.attempt_id,a.order_id,p_user_id);
 RETURN pg_catalog.jsonb_build_object('attempt_id',a.attempt_id,'intent_id',a.intent_id,
 'order_id',a.order_id,'receipt',a.receipt,'amount',a.amount::text,'currency',a.currency);
END;
$body$;
REVOKE ALL ON FUNCTION public.claim_server_store_live_dispatch(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.claim_server_store_live_dispatch(uuid,uuid) TO service_role;


CREATE FUNCTION public.bind_server_store_live_provider_order(
 p_order_id uuid,p_user_id uuid,p_attempt_id uuid,p_provider_order_id text,p_receipt text,p_amount numeric,p_currency text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $body$
DECLARE a private.evo_store_provider_order_attempts%rowtype; result jsonb;
 pay public.payments%rowtype; checked jsonb;
BEGIN
 checked:=private.preflight_server_store_payment(p_order_id,p_user_id);
 IF NOT EXISTS(SELECT 1 FROM private.evo_store_live_dispatch_claims c
 WHERE c.attempt_id=p_attempt_id AND c.order_id=p_order_id AND c.buyer_id=p_user_id)
 OR EXISTS(SELECT 1 FROM private.evo_store_test_dispatch_evidence t WHERE t.attempt_id=p_attempt_id)
 THEN RAISE EXCEPTION 'STORE_LIVE_CLAIM_INVALID'; END IF;
 SELECT * INTO a FROM private.evo_store_provider_order_attempts WHERE attempt_id=p_attempt_id AND order_id=p_order_id FOR UPDATE;
 IF NOT FOUND OR a.state<>'dispatch_uncertain' OR a.amount IS DISTINCT FROM (checked->>'amount')::numeric
 OR a.currency IS DISTINCT FROM checked->>'currency' THEN RAISE EXCEPTION 'STORE_LIVE_ATTEMPT_INVALID'; END IF;
 IF NOT EXISTS(SELECT 1 FROM private.evo_store_razorpay_intent_claims c
 WHERE c.intent_id=a.intent_id AND c.order_id=p_order_id AND c.user_id=p_user_id AND c.state='reserved')
 THEN RAISE EXCEPTION 'STORE_LIVE_INTENT_INVALID'; END IF;
 result:=private.correlate_evo_store_provider_order(p_attempt_id,p_provider_order_id,p_receipt,p_amount,p_currency);
 INSERT INTO public.payments(order_id,provider,provider_order_id,amount,currency,status,metadata)
 VALUES(p_order_id,'razorpay',p_provider_order_id,a.amount,a.currency,'pending',
 pg_catalog.jsonb_build_object('source','store','attempt_id',a.attempt_id,'mode','live')) RETURNING * INTO pay;
 INSERT INTO private.evo_store_live_payment_bindings(order_id,attempt_id,provider_order_id)
 VALUES(p_order_id,p_attempt_id,p_provider_order_id);
 RETURN pg_catalog.jsonb_build_object('order_id',p_order_id,'payment_id',pay.id,'provider_order_id',p_provider_order_id,'bound',true,'payment_ready',false);
END;
$body$;
REVOKE ALL ON FUNCTION public.bind_server_store_live_provider_order(uuid,uuid,uuid,text,text,numeric,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bind_server_store_live_provider_order(uuid,uuid,uuid,text,text,numeric,text) TO service_role;
COMMIT;
