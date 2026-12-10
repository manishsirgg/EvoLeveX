-- Requires reviewed and validated 418–420. No production application yet.
BEGIN;
CREATE FUNCTION public.confirm_server_store_capture(p_payment_id uuid,p_user_id uuid,p_provider_order_id text,p_provider_payment_id text,p_amount_subunits bigint,p_currency text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $body$
DECLARE oid uuid;
BEGIN
 SELECT p.order_id INTO oid FROM public.payments p JOIN public.orders o ON o.id=p.order_id
 JOIN private.evo_store_live_payment_bindings b ON b.order_id=o.id
 WHERE p.id=p_payment_id AND o.user_id=p_user_id AND p.provider='razorpay'
 AND p.provider_order_id=p_provider_order_id AND b.provider_order_id=p_provider_order_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'STORE_CAPTURE_NOT_OWNED'; END IF;
 RETURN private.settle_verified_store_capture(oid,p_provider_order_id,p_provider_payment_id,p_amount_subunits,p_currency);
END;
$body$;
REVOKE ALL ON FUNCTION public.confirm_server_store_capture(uuid,uuid,text,text,bigint,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.confirm_server_store_capture(uuid,uuid,text,text,bigint,text) TO service_role;
CREATE FUNCTION public.reconcile_server_store_capture_event(p_provider_event_id text,p_payload_sha256 text,p_provider_order_id text,p_provider_payment_id text,p_amount_subunits bigint,p_currency text)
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
 IF result->>'settled' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'STORE_CAPTURE_EVENT_UNSETTLED'; END IF;
 UPDATE public.payment_webhook_events SET processing_status='processed',processed_at=pg_catalog.now(),processing_error=NULL,safe_error_code=NULL WHERE id=e.id;
 RETURN pg_catalog.jsonb_build_object('processing_status','processed');
END;
$body$;
REVOKE ALL ON FUNCTION public.reconcile_server_store_capture_event(text,text,text,text,bigint,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reconcile_server_store_capture_event(text,text,text,text,bigint,text) TO service_role;
COMMIT;
