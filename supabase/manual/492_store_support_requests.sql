-- Customer requests record intent only. No order, stock, payment or provider mutation.
BEGIN;
CREATE TABLE public.evo_store_support_requests(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
 request_type text NOT NULL CHECK(request_type IN ('cancel','refund','return','replacement')),
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 10 AND 1000),
 state text NOT NULL DEFAULT 'requested' CHECK(state IN ('requested','in_review','resolved','declined','withdrawn')),
 response text CHECK(response IS NULL OR length(btrim(response)) BETWEEN 10 AND 1000),
 handled_by uuid,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX evo_store_one_open_request ON public.evo_store_support_requests(order_id) WHERE state IN ('requested','in_review');
CREATE INDEX evo_store_support_request_queue ON public.evo_store_support_requests(state,created_at);
CREATE INDEX evo_store_support_requests_owner ON public.evo_store_support_requests(user_id,order_id,created_at DESC);
ALTER TABLE public.evo_store_support_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.evo_store_support_requests FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT(id,order_id,user_id,request_type,reason,state,response,created_at,updated_at) ON public.evo_store_support_requests TO authenticated;
GRANT SELECT,INSERT,UPDATE ON public.evo_store_support_requests TO service_role;
CREATE POLICY store_support_owner_read ON public.evo_store_support_requests FOR SELECT TO authenticated
 USING(user_id=(SELECT auth.uid()) AND EXISTS(SELECT 1 FROM public.orders o WHERE o.id=order_id AND o.user_id=(SELECT auth.uid())));
CREATE TABLE private.evo_store_support_request_events(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 request_id uuid NOT NULL REFERENCES public.evo_store_support_requests(id),
 state text NOT NULL CHECK(state IN ('requested','in_review','resolved','declined','withdrawn')),
 response text, actor_id uuid NOT NULL, recorded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.evo_store_support_request_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.evo_store_support_request_events FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION private.on_store_support_request()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.state<>'requested' OR NEW.handled_by IS NOT NULL OR NEW.response IS NOT NULL THEN RAISE EXCEPTION 'STORE_REQUEST_INVALID_INITIAL_STATE'; END IF;
  INSERT INTO private.evo_store_support_request_events(request_id,state,actor_id) VALUES(NEW.id,NEW.state,NEW.user_id);
  RETURN NEW;
 END IF;
 IF NEW.id IS DISTINCT FROM OLD.id OR NEW.order_id IS DISTINCT FROM OLD.order_id OR NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.request_type IS DISTINCT FROM OLD.request_type OR NEW.reason IS DISTINCT FROM OLD.reason OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN RAISE EXCEPTION 'STORE_REQUEST_IMMUTABLE'; END IF;
 IF NOT ((OLD.state='requested' AND NEW.state IN ('in_review','declined','withdrawn')) OR (OLD.state='in_review' AND NEW.state IN ('resolved','declined','withdrawn'))) THEN RAISE EXCEPTION 'STORE_REQUEST_INVALID_TRANSITION'; END IF;
 IF NEW.state='withdrawn' THEN
  IF NEW.handled_by IS DISTINCT FROM NEW.user_id OR NEW.response IS NOT NULL THEN RAISE EXCEPTION 'STORE_REQUEST_INVALID_WITHDRAWAL'; END IF;
 ELSE
  IF NEW.handled_by IS NULL OR NOT EXISTS(SELECT 1 FROM public.user_roles u JOIN public.roles r ON r.id=u.role_id WHERE u.user_id=NEW.handled_by AND r.code IN ('admin','super_admin')) THEN RAISE EXCEPTION 'STORE_REQUEST_ADMIN_REQUIRED'; END IF;
  IF NEW.state IN ('resolved','declined') AND NEW.response IS NULL THEN RAISE EXCEPTION 'STORE_REQUEST_RESPONSE_REQUIRED'; END IF;
 END IF;
 INSERT INTO private.evo_store_support_request_events(request_id,state,response,actor_id) VALUES(NEW.id,NEW.state,NEW.response,NEW.handled_by);
 IF NEW.state<>'withdrawn' THEN
  INSERT INTO public.notifications(user_id,type,title,body,action_url,metadata) VALUES(NEW.user_id,'commerce','Order support request updated','View the latest response in your order details.','/account/orders/'||NEW.order_id::text,pg_catalog.jsonb_build_object('support_request_id',NEW.id));
 END IF;
 RETURN NEW;
END;
$body$;
REVOKE ALL ON FUNCTION private.on_store_support_request() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER evo_store_support_request_audit AFTER INSERT OR UPDATE ON public.evo_store_support_requests FOR EACH ROW EXECUTE FUNCTION private.on_store_support_request();
COMMIT;
