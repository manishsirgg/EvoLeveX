-- Requires validated Store settlement scripts 418–422. No production application yet.
BEGIN;
CREATE TABLE public.evo_store_shipments(
 order_id uuid PRIMARY KEY REFERENCES public.orders(id) ON DELETE RESTRICT,
 status text NOT NULL CHECK(status IN ('processing','packed','shipped','delivered')),
 courier text, tracking_number text,
 processing_at timestamptz NOT NULL DEFAULT now(),
 packed_at timestamptz, shipped_at timestamptz, delivered_at timestamptz,
 CHECK((status='processing' AND packed_at IS NULL AND shipped_at IS NULL AND delivered_at IS NULL)
 OR (status='packed' AND packed_at IS NOT NULL AND shipped_at IS NULL AND delivered_at IS NULL)
 OR (status='shipped' AND packed_at IS NOT NULL AND shipped_at IS NOT NULL AND delivered_at IS NULL)
 OR (status='delivered' AND packed_at IS NOT NULL AND shipped_at IS NOT NULL AND delivered_at IS NOT NULL)),
 CHECK((shipped_at IS NULL AND courier IS NULL AND tracking_number IS NULL)
 OR (shipped_at IS NOT NULL AND courier IS NOT NULL AND tracking_number IS NOT NULL
 AND length(btrim(courier)) BETWEEN 1 AND 80 AND length(btrim(tracking_number)) BETWEEN 1 AND 100))
);
ALTER TABLE public.evo_store_shipments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.evo_store_shipments FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.evo_store_shipments TO authenticated;
CREATE POLICY store_shipment_owner_read ON public.evo_store_shipments FOR SELECT TO authenticated
 USING(EXISTS(SELECT 1 FROM public.orders o WHERE o.id=order_id AND o.user_id=(SELECT auth.uid())));
CREATE POLICY store_shipment_staff_read ON public.evo_store_shipments FOR SELECT TO authenticated USING((SELECT private.is_staff()));
CREATE TABLE private.evo_store_shipment_events(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 order_id uuid NOT NULL REFERENCES public.evo_store_shipments(order_id),
 actor_id uuid NOT NULL REFERENCES auth.users(id),
 status text NOT NULL CHECK(status IN ('processing','packed','shipped','delivered')),
 recorded_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(order_id,status)
);
ALTER TABLE private.evo_store_shipment_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.evo_store_shipment_events FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.advance_server_store_shipment(p_order_id uuid,p_actor_id uuid,p_status text,p_courier text DEFAULT NULL,p_tracking_number text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $body$
DECLARE o public.orders%rowtype; h public.evo_store_checkouts%rowtype; s public.evo_store_shipments%rowtype;
 expected text; stamp timestamptz:=pg_catalog.clock_timestamp();
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.user_roles u JOIN public.roles r ON r.id=u.role_id WHERE u.user_id=p_actor_id AND r.code IN ('admin','super_admin')) THEN RAISE EXCEPTION 'STORE_SHIPMENT_OPERATOR_DENIED'; END IF;
 IF p_status IS NULL OR p_status NOT IN ('processing','packed','shipped','delivered') THEN RAISE EXCEPTION 'STORE_SHIPMENT_STATUS_INVALID'; END IF;
 IF p_status='shipped' THEN
  IF p_courier IS NULL OR p_tracking_number IS NULL OR length(btrim(p_courier)) NOT BETWEEN 1 AND 80
   OR length(btrim(p_tracking_number)) NOT BETWEEN 1 AND 100 OR p_courier ~ '[[:cntrl:]]' OR p_tracking_number ~ '[[:cntrl:]]'
  THEN RAISE EXCEPTION 'STORE_SHIPMENT_TRACKING_INVALID'; END IF;
 ELSIF p_courier IS NOT NULL OR p_tracking_number IS NOT NULL THEN RAISE EXCEPTION 'STORE_SHIPMENT_TRACKING_UNEXPECTED'; END IF;
 -- Match capture/refund lock order: hold then order then shipment.
 SELECT c.* INTO h FROM public.evo_store_checkouts c JOIN private.evo_store_checkout_order_links l ON l.checkout_id=c.id WHERE l.order_id=p_order_id FOR UPDATE OF c;
 IF NOT FOUND OR h.status<>'consumed' THEN RAISE EXCEPTION 'STORE_SHIPMENT_HOLD_INVALID'; END IF;
 SELECT * INTO o FROM public.orders WHERE id=p_order_id AND user_id=h.user_id FOR UPDATE;
 IF NOT FOUND OR o.status<>'confirmed' OR o.payment_status<>'paid'
 OR NOT EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND i.source='store')
 OR EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND i.source IS DISTINCT FROM 'store')
 OR NOT EXISTS(SELECT 1 FROM public.payments p JOIN private.evo_store_live_payment_bindings b ON b.order_id=p.order_id AND b.provider_order_id=p.provider_order_id
 WHERE p.order_id=o.id AND p.provider='razorpay' AND p.status='paid' AND p.provider_payment_id IS NOT NULL AND p.amount=o.total_amount AND p.currency=o.currency AND p.refunded_amount=0)
 THEN RAISE EXCEPTION 'STORE_SHIPMENT_ORDER_NOT_ELIGIBLE'; END IF;
 SELECT * INTO s FROM public.evo_store_shipments WHERE order_id=o.id FOR UPDATE;
 IF FOUND THEN
  IF s.status=p_status THEN
   IF p_status='shipped' AND (s.courier IS DISTINCT FROM btrim(p_courier) OR s.tracking_number IS DISTINCT FROM btrim(p_tracking_number)) THEN RAISE EXCEPTION 'STORE_SHIPMENT_TRACKING_CONFLICT'; END IF;
   RETURN pg_catalog.jsonb_build_object('status',s.status,'duplicate',true);
  END IF;
  expected:=CASE s.status WHEN 'processing' THEN 'packed' WHEN 'packed' THEN 'shipped' WHEN 'shipped' THEN 'delivered' END;
  IF expected IS DISTINCT FROM p_status THEN RAISE EXCEPTION 'STORE_SHIPMENT_TRANSITION_INVALID'; END IF;
  UPDATE public.evo_store_shipments SET status=p_status,
   packed_at=CASE WHEN p_status='packed' THEN stamp ELSE packed_at END,
   shipped_at=CASE WHEN p_status='shipped' THEN stamp ELSE shipped_at END,
   delivered_at=CASE WHEN p_status='delivered' THEN stamp ELSE delivered_at END,
   courier=CASE WHEN p_status='shipped' THEN btrim(p_courier) ELSE courier END,
   tracking_number=CASE WHEN p_status='shipped' THEN btrim(p_tracking_number) ELSE tracking_number END
   WHERE order_id=o.id;
 ELSE
  IF p_status<>'processing' THEN RAISE EXCEPTION 'STORE_SHIPMENT_TRANSITION_INVALID'; END IF;
  INSERT INTO public.evo_store_shipments(order_id,status,processing_at) VALUES(o.id,'processing',stamp);
 END IF;
 INSERT INTO private.evo_store_shipment_events(order_id,actor_id,status) VALUES(o.id,p_actor_id,p_status);
 RETURN pg_catalog.jsonb_build_object('status',p_status,'duplicate',false);
END;
$body$;
REVOKE ALL ON FUNCTION public.advance_server_store_shipment(uuid,uuid,text,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.advance_server_store_shipment(uuid,uuid,text,text,text) TO service_role;
COMMIT;
