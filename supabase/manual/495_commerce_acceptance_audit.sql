-- Read-only staff audit and non-issued invoice previews. No tax calculation or document issuance.
BEGIN;
CREATE FUNCTION public.get_server_commerce_audit(p_actor uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.user_roles u JOIN public.roles r ON r.id=u.role_id WHERE u.user_id=p_actor AND r.code IN ('admin','super_admin')) THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;
 RETURN jsonb_build_object(
 'paid_vault',(SELECT count(DISTINCT o.id) FROM public.orders o JOIN public.order_items i ON i.order_id=o.id WHERE o.payment_status='paid' AND i.source='evo_vault'),
 'paid_store',(SELECT count(DISTINCT o.id) FROM public.orders o JOIN public.order_items i ON i.order_id=o.id WHERE o.payment_status='paid' AND i.source='store'),
 'paid_without_matching_payment',(SELECT count(*) FROM public.orders o WHERE o.payment_status='paid' AND NOT EXISTS(SELECT 1 FROM public.payments p WHERE p.order_id=o.id AND p.status='paid' AND p.amount=o.total_amount AND p.currency=o.currency AND p.paid_at IS NOT NULL)),
 'paid_digital_missing_access',(SELECT count(*) FROM public.order_items i JOIN public.orders o ON o.id=i.order_id WHERE i.source='evo_vault' AND o.payment_status='paid' AND NOT EXISTS(SELECT 1 FROM public.digital_access a WHERE a.order_item_id=i.id AND a.status='active' AND a.revoked_at IS NULL AND (a.expires_at IS NULL OR a.expires_at>now()))),
 'refunded_digital_active_access',(SELECT count(*) FROM public.digital_access a JOIN public.order_items i ON i.id=a.order_item_id JOIN public.orders o ON o.id=i.order_id WHERE o.payment_status='refunded' AND i.source='evo_vault' AND a.status='active'),
 'paid_store_missing_snapshot',(SELECT count(DISTINCT o.id) FROM public.orders o JOIN public.order_items i ON i.order_id=o.id WHERE i.source='store' AND o.payment_status='paid' AND NOT EXISTS(SELECT 1 FROM private.evo_store_merchant_order_financial_snapshots s WHERE s.order_id=o.id AND s.payable_total=o.total_amount AND s.currency=o.currency)),
 'active_expired_holds',(SELECT count(*) FROM public.evo_store_checkouts WHERE status='active' AND expires_at<now()),
 'expired_pending_orders',(SELECT count(*) FROM public.orders WHERE status='pending' AND payment_status='pending' AND checkout_expires_at<now()),
 'inventory_invalid',(SELECT count(*) FROM public.evo_store_inventory WHERE quantity_reserved>quantity_on_hand OR quantity_reserved<0 OR quantity_on_hand<0),
 'failed_webhooks',(SELECT count(*) FROM public.payment_webhook_events WHERE processing_status='failed'),
 'processed_refunds',(SELECT count(*) FROM public.payment_refunds WHERE status='processed'),
 'shipments',(SELECT count(*) FROM public.evo_store_shipments),
 'support_requests',(SELECT count(*) FROM public.evo_store_support_requests),
 'recent_orders',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC,x.id) FROM (
 SELECT o.id,o.created_at,o.currency,o.total_amount,o.payment_status FROM public.orders o
 WHERE o.payment_status IN ('paid','partially_refunded','refunded')
 AND EXISTS(SELECT 1 FROM public.payments p WHERE p.order_id=o.id AND p.paid_at IS NOT NULL AND p.currency=o.currency AND p.amount=o.total_amount AND p.status IN ('paid','partially_refunded','refunded'))
 AND EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND i.source IN ('store','evo_vault'))
 ORDER BY o.created_at DESC,o.id LIMIT 100) x),'[]'::jsonb)
 );
END;
$body$;
CREATE FUNCTION public.get_server_invoice_draft(p_actor uuid,p_order_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE result jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.user_roles u JOIN public.roles r ON r.id=u.role_id WHERE u.user_id=p_actor AND r.code IN ('admin','super_admin')) THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;
 SELECT jsonb_build_object('order',to_jsonb(x),
 'items',(SELECT coalesce(jsonb_agg(to_jsonb(i) ORDER BY i.id),'[]'::jsonb) FROM (SELECT id,source,product_name_snapshot,sku_snapshot,quantity,unit_price,discount_amount,total_price FROM public.order_items WHERE order_id=x.id) i),
 'recorded_store_tax',(SELECT s.product_tax_included FROM private.evo_store_merchant_order_financial_snapshots s WHERE s.order_id=x.id AND s.currency=x.currency AND s.payable_total=x.total_amount),
 'refund_amount',(SELECT coalesce(sum(p.refunded_amount),0) FROM public.payments p WHERE p.order_id=x.id AND p.currency=x.currency AND p.paid_at IS NOT NULL))
 INTO result FROM (SELECT id,created_at,currency,subtotal,discount_amount,shipping_amount,tax_amount,total_amount,payment_status,shipping_name,shipping_address_line1,shipping_address_line2,shipping_city,shipping_state,shipping_postal_code,shipping_country
 FROM public.orders o WHERE o.id=p_order_id AND o.payment_status IN ('paid','partially_refunded','refunded')
 AND EXISTS(SELECT 1 FROM public.payments p WHERE p.order_id=o.id AND p.paid_at IS NOT NULL AND p.currency=o.currency AND p.amount=o.total_amount AND p.status IN ('paid','partially_refunded','refunded'))
 AND EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND i.source IN ('store','evo_vault'))) x;
 RETURN result;
END;
$body$;
REVOKE ALL ON FUNCTION public.get_server_commerce_audit(uuid),public.get_server_invoice_draft(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_server_commerce_audit(uuid),public.get_server_invoice_draft(uuid,uuid) TO service_role;
COMMIT;
