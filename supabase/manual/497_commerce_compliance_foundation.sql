-- Consolidated billing jurisdiction and compliance review. Draft only.
BEGIN;
CREATE TABLE public.evo_commerce_billing_evidence (
 order_id uuid PRIMARY KEY REFERENCES public.orders(id),
 country text NOT NULL CHECK(country ~ '^[A-Z]{2}$'),
 region text NOT NULL CHECK(length(region) BETWEEN 1 AND 100),
 recipient_name text NOT NULL CHECK(length(recipient_name) BETWEEN 1 AND 200),
 address_line text NOT NULL CHECK(length(address_line) BETWEEN 1 AND 300),
 city text NOT NULL CHECK(length(city) BETWEEN 1 AND 120),
 postal_code text NOT NULL CHECK(length(postal_code)<=30),
 gstin text NOT NULL DEFAULT '' CHECK(gstin='' OR (country='IN' AND gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$')),
 captured_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.evo_commerce_billing_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.evo_commerce_billing_evidence FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.evo_commerce_billing_evidence TO service_role;

CREATE FUNCTION public.reserve_server_vault_payment_with_billing(p_order_id uuid,p_user_id uuid,p_billing jsonb)
RETURNS TABLE(payment_id uuid,order_id uuid,amount numeric,currency text,provider_order_id text,checkout_expires_at timestamptz,created boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v public.evo_commerce_billing_evidence%rowtype;
BEGIN
 -- Same lock as the underlying reservation RPC; lock and evidence insertion occur atomically.
 PERFORM pg_catalog.pg_advisory_xact_lock((('x'||pg_catalog.substr(pg_catalog.md5(p_order_id::text),1,16))::bit(64)::bigint));
 IF NOT EXISTS(SELECT 1 FROM public.orders o WHERE o.id=p_order_id AND o.user_id=p_user_id AND o.status='pending' AND o.payment_status='pending' AND o.checkout_expires_at>now()) THEN RAISE EXCEPTION 'ORDER_UNAVAILABLE'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=p_order_id AND i.source='evo_vault') THEN RAISE EXCEPTION 'VAULT_REQUIRED'; END IF;
 SELECT b.* INTO v FROM public.evo_commerce_billing_evidence b WHERE b.order_id=p_order_id;
 IF FOUND THEN
  IF (v.country,v.region,v.recipient_name,v.address_line,v.city,v.postal_code,v.gstin) IS DISTINCT FROM
    (p_billing->>'country',p_billing->>'region',p_billing->>'recipient_name',p_billing->>'address_line',p_billing->>'city',p_billing->>'postal_code',p_billing->>'gstin') THEN RAISE EXCEPTION 'BILLING_ALREADY_RESERVED'; END IF;
 ELSE
  IF EXISTS(SELECT 1 FROM public.payments p WHERE p.order_id=p_order_id) THEN RAISE EXCEPTION 'LEGACY_RESERVATION_REVIEW'; END IF;
  INSERT INTO public.evo_commerce_billing_evidence(order_id,country,region,recipient_name,address_line,city,postal_code,gstin)
  VALUES(p_order_id,p_billing->>'country',p_billing->>'region',p_billing->>'recipient_name',p_billing->>'address_line',p_billing->>'city',p_billing->>'postal_code',p_billing->>'gstin');
 END IF;
 RETURN QUERY SELECT * FROM public.reserve_server_vault_payment(p_order_id,p_user_id);
END;$$;
REVOKE ALL ON FUNCTION public.reserve_server_vault_payment_with_billing(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reserve_server_vault_payment_with_billing(uuid,uuid,jsonb) TO service_role;

-- Append-only proposed rules, separate from the editable legacy draft and from live pricing.
CREATE TABLE public.evo_commerce_tax_rule_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 catalog_group text NOT NULL CHECK(catalog_group IN ('store','physical_book','ebook','course')),
 product_scope text NOT NULL CHECK(length(product_scope) BETWEEN 1 AND 200),
 market text NOT NULL CHECK(market ~ '^[A-Z]{2}$'),
 classification_code text NOT NULL CHECK(classification_code ~ '^([0-9]{4}|[0-9]{6}|[0-9]{8})$'),
 treatment text NOT NULL CHECK(treatment IN ('inclusive','exclusive','zero_rated','exempt')),
 tax_rate numeric(5,2) NOT NULL CHECK(tax_rate BETWEEN 0 AND 100),
 effective_from date NOT NULL,
 effective_until date CHECK(effective_until IS NULL OR effective_until>=effective_from),
 source_reference text NOT NULL CHECK(length(source_reference) BETWEEN 1 AND 500),
 review_reference text NOT NULL DEFAULT '' CHECK(length(review_reference)<=500),
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(treatment NOT IN ('zero_rated','exempt') OR tax_rate=0)
);
ALTER TABLE public.evo_commerce_tax_rule_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.evo_commerce_tax_rule_versions FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.evo_commerce_tax_rule_versions TO service_role;

CREATE TABLE public.evo_commerce_export_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 market text NOT NULL CHECK(market ~ '^[A-Z]{2}$' AND market<>'IN'),
 catalog_group text NOT NULL CHECK(catalog_group IN ('store','physical_book','ebook','course')),
 financial_year integer NOT NULL CHECK(financial_year BETWEEN 2020 AND 2099),
 lut_reference text NOT NULL DEFAULT '' CHECK(length(lut_reference)<=500),
 iec_reference text NOT NULL DEFAULT '' CHECK(length(iec_reference)<=500),
 destination_policy text NOT NULL DEFAULT '' CHECK(length(destination_policy)<=1000),
 remittance_policy text NOT NULL DEFAULT '' CHECK(length(remittance_policy)<=1000),
 review_reference text NOT NULL DEFAULT '' CHECK(length(review_reference)<=500),
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.evo_commerce_export_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.evo_commerce_export_reviews FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.evo_commerce_export_reviews TO service_role;

-- Ledger reports original verified payment receipts and confirmed refunds as separate entries.
CREATE FUNCTION public.get_server_commerce_ledger(p_actor uuid,p_from date,p_until date)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $ledger$
DECLARE result jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.user_roles u JOIN public.roles r ON r.id=u.role_id WHERE u.user_id=p_actor AND r.code IN ('admin','super_admin')) THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;
 IF p_from IS NULL OR p_until IS NULL OR p_until<=p_from OR p_until-p_from>366 THEN RAISE EXCEPTION 'INVALID_RANGE'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(y) ORDER BY y.event_date,y.reference),'[]'::jsonb) INTO result FROM (SELECT x.* FROM (
 SELECT p.paid_at AS event_date,'payment'::text AS event_type,p.id AS reference,o.id AS order_id,p.currency::text AS currency,p.amount,coalesce(b.country,o.shipping_country) AS billing_country,coalesce(b.region,o.shipping_state) AS billing_region
 FROM public.payments p JOIN public.orders o ON o.id=p.order_id LEFT JOIN public.evo_commerce_billing_evidence b ON b.order_id=o.id
 WHERE p.paid_at IS NOT NULL AND p.status IN ('paid','partially_refunded','refunded') AND p.amount=o.total_amount AND p.currency=o.currency
 AND EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND i.source IN ('store','evo_vault'))
 UNION ALL
 SELECT r.processed_at,'refund'::text,r.id,o.id,r.currency::text,-r.amount,coalesce(b.country,o.shipping_country),coalesce(b.region,o.shipping_state)
 FROM public.payment_refunds r JOIN public.payments p ON p.id=r.payment_id JOIN public.orders o ON o.id=p.order_id LEFT JOIN public.evo_commerce_billing_evidence b ON b.order_id=o.id
 WHERE r.status='processed' AND r.processed_at IS NOT NULL AND r.currency=p.currency::text AND p.paid_at IS NOT NULL AND p.amount=o.total_amount AND p.currency=o.currency AND EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND i.source IN ('store','evo_vault'))
 ) x WHERE x.event_date >= (p_from::timestamp AT TIME ZONE 'Asia/Kolkata') AND x.event_date < (p_until::timestamp AT TIME ZONE 'Asia/Kolkata') ORDER BY x.event_date,x.reference LIMIT 10001) y;
 RETURN result;
END;$ledger$;
REVOKE ALL ON FUNCTION public.get_server_commerce_ledger(uuid,date,date) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_server_commerce_ledger(uuid,date,date) TO service_role;
COMMIT;
