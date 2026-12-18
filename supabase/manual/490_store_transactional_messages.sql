-- Run once after the application PR is merged. Future events only; no historical mail backfill.
BEGIN;
CREATE TABLE public.evo_store_transactional_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
 event text NOT NULL CHECK(event IN ('confirmed','shipped','delivered')),
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','sending','submitted','needs_review','skipped')),
 created_at timestamptz NOT NULL DEFAULT now(),
 claimed_at timestamptz,
 finished_at timestamptz,
 provider_message_id text,
 reason text,
 UNIQUE(order_id,event)
);
ALTER TABLE public.evo_store_transactional_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.evo_store_transactional_messages FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,UPDATE ON public.evo_store_transactional_messages TO service_role;
CREATE INDEX evo_store_transactional_pending_idx ON public.evo_store_transactional_messages(state,created_at);

CREATE FUNCTION private.queue_store_transactional_message(p_order uuid,p_event text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_user uuid; v_id uuid; v_title text; v_body text;
BEGIN
 SELECT o.user_id INTO v_user FROM public.orders o WHERE o.id=p_order
 AND EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND i.source='store')
 AND NOT EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND i.source IS DISTINCT FROM 'store');
 IF NOT FOUND THEN RETURN; END IF;
 INSERT INTO public.evo_store_transactional_messages(order_id,event) VALUES(p_order,p_event)
 ON CONFLICT(order_id,event) DO NOTHING RETURNING id INTO v_id;
 IF v_id IS NULL THEN RETURN; END IF;
 v_title:=CASE p_event WHEN 'confirmed' THEN 'Order confirmed' WHEN 'shipped' THEN 'Order shipped' WHEN 'delivered' THEN 'Order delivered' END;
 v_body:=CASE p_event WHEN 'confirmed' THEN 'Payment received. View your order details.' WHEN 'shipped' THEN 'Your order has shipped. View tracking details.' WHEN 'delivered' THEN 'Your order has been marked delivered.' END;
 INSERT INTO public.notifications(user_id,type,title,body,action_url,metadata)
 SELECT v_user,'commerce',v_title,v_body,'/account/orders/'||p_order::text,
 pg_catalog.jsonb_build_object('store_message_id',v_id,'order_id',p_order)
 WHERE EXISTS(SELECT 1 FROM public.profiles WHERE id=v_user);
END;
$body$;
REVOKE ALL ON FUNCTION private.queue_store_transactional_message(uuid,text) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION private.on_store_transactional_order()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
BEGIN
 IF NEW.status='confirmed' AND NEW.payment_status='paid'
 AND (OLD.status IS DISTINCT FROM NEW.status OR OLD.payment_status IS DISTINCT FROM NEW.payment_status) THEN
  PERFORM private.queue_store_transactional_message(NEW.id,'confirmed');
 END IF;
 RETURN NEW;
END;
$body$;
REVOKE ALL ON FUNCTION private.on_store_transactional_order() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER evo_store_transactional_order AFTER UPDATE OF status,payment_status ON public.orders
 FOR EACH ROW EXECUTE FUNCTION private.on_store_transactional_order();

CREATE FUNCTION private.on_store_transactional_shipment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
BEGIN
 IF NEW.status IN ('shipped','delivered') AND OLD.status IS DISTINCT FROM NEW.status THEN
  PERFORM private.queue_store_transactional_message(NEW.order_id,NEW.status);
 END IF;
 RETURN NEW;
END;
$body$;
REVOKE ALL ON FUNCTION private.on_store_transactional_shipment() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER evo_store_transactional_shipment AFTER UPDATE OF status ON public.evo_store_shipments
 FOR EACH ROW EXECUTE FUNCTION private.on_store_transactional_shipment();
COMMIT;
