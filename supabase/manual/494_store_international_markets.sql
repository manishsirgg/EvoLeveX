-- Core merchant market configuration. No markets are activated by installation.
BEGIN;
CREATE FUNCTION public.check_store_merchant_market(p_address_id uuid,p_currency text,p_variant_ids uuid[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE country text; currencies jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
 IF p_variant_ids IS NULL OR cardinality(p_variant_ids) NOT BETWEEN 1 AND 50 OR NOT private.evo_store_currency_supported(p_currency) THEN RAISE EXCEPTION 'INVALID_CART'; END IF;
 SELECT CASE WHEN upper(btrim(a.country))='INDIA' THEN 'IN' ELSE upper(btrim(a.country)) END INTO country
 FROM public.addresses a WHERE a.id=p_address_id AND a.user_id=auth.uid();
 IF country IS NULL OR country !~ '^[A-Z]{2}$' THEN RETURN jsonb_build_object('status','address'); END IF;
 -- Match the existing merchant quote and finalization requirements, without creating holds.
 IF EXISTS(SELECT 1 FROM unnest(p_variant_ids) i(id)
 WHERE NOT EXISTS(SELECT 1 FROM private.evo_store_merchant_delivery_eligibility e
 JOIN private.evo_store_global_inclusive_tax_rules t ON t.variant_id=e.variant_id AND t.country_code=e.country_code
 WHERE e.variant_id=i.id AND e.country_code=country AND e.enabled AND t.enabled)
 OR EXISTS(SELECT 1 FROM private.evo_store_printful_variant_maps m WHERE m.variant_id=i.id))
 THEN RETURN jsonb_build_object('status','variant'); END IF;
 SELECT coalesce(jsonb_agg(c.currency ORDER BY c.currency),'[]'::jsonb) INTO currencies
 FROM private.evo_store_global_financial_clearances c
 JOIN private.evo_store_global_shipping_rates s USING(country_code,currency)
 JOIN private.evo_store_merchant_final_charge_rules r USING(country_code,currency)
 WHERE c.country_code=country AND c.enabled AND c.shipping_tax_reviewed AND c.import_duties_reviewed
 AND c.merchant_fulfillment_reviewed AND c.payment_currency_reviewed AND s.enabled AND r.enabled AND r.import_duties_amount=0;
 RETURN jsonb_build_object('status',CASE WHEN currencies ? p_currency THEN 'ready' ELSE 'market' END,'currencies',currencies);
END;
$body$;
REVOKE ALL ON FUNCTION public.check_store_merchant_market(uuid,text,uuid[]) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.check_store_merchant_market(uuid,text,uuid[]) TO authenticated;

-- Operator manages only approved zero-additional-charge markets, one selected merchant variant at a time.
CREATE FUNCTION public.get_server_store_markets(p_actor uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.user_roles u JOIN public.roles r ON r.id=u.role_id WHERE u.user_id=p_actor AND r.code IN ('admin','super_admin')) THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;
 RETURN jsonb_build_object(
 'markets',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.country_code,x.currency) FROM (
 SELECT c.country_code,c.currency,c.enabled,coalesce(s.enabled,false) AS shipping_enabled,
 coalesce(r.enabled AND r.import_duties_amount=0,false) AS charges_ready,
 (c.shipping_tax_reviewed AND c.import_duties_reviewed AND c.merchant_fulfillment_reviewed AND c.payment_currency_reviewed) AS reviewed,
 c.review_reference,c.updated_at
 FROM private.evo_store_global_financial_clearances c
 LEFT JOIN private.evo_store_global_shipping_rates s USING(country_code,currency)
 LEFT JOIN private.evo_store_merchant_final_charge_rules r USING(country_code,currency)) x),'[]'::jsonb),
 'variants',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.name,x.sku) FROM (
 SELECT v.id,p.name,v.sku FROM public.evo_store_variants v JOIN public.evo_store_products p ON p.id=v.product_id
 WHERE v.is_active AND p.is_active AND p.publication_status='published' AND p.product_mode='physical'
 AND NOT EXISTS(SELECT 1 FROM private.evo_store_printful_product_maps m WHERE m.product_id=p.id)) x),'[]'::jsonb),
 'rules',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.country_code,x.variant_id) FROM (
 SELECT e.country_code,e.variant_id,e.enabled AND t.enabled AS enabled,t.inclusive_rate_percent
 FROM private.evo_store_merchant_delivery_eligibility e JOIN private.evo_store_global_inclusive_tax_rules t USING(country_code,variant_id)) x),'[]'::jsonb));
END;
$body$;

CREATE FUNCTION public.save_server_store_market(p_actor uuid,p_country text,p_currency text,p_variant_id uuid,p_rate numeric,p_reference text,p_confirmed boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.user_roles u JOIN public.roles r ON r.id=u.role_id WHERE u.user_id=p_actor AND r.code IN ('admin','super_admin')) THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;
 IF p_confirmed IS DISTINCT FROM true OR p_country IS NULL OR p_country !~ '^[A-Z]{2}$'
 OR p_currency IS NULL OR NOT private.evo_store_currency_supported(p_currency)
 OR p_rate IS NULL OR p_rate NOT BETWEEN 0 AND 100 OR p_rate<>round(p_rate,3)
 OR p_reference IS NULL OR length(btrim(p_reference)) NOT BETWEEN 12 AND 500 THEN RAISE EXCEPTION 'APPROVED_POLICY_REQUIRED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('store-market:'||p_country,0));
 PERFORM 1 FROM public.evo_store_variants v JOIN public.evo_store_products p ON p.id=v.product_id
 WHERE v.id=p_variant_id AND v.is_active AND p.is_active AND p.publication_status='published' AND p.product_mode='physical'
 AND NOT EXISTS(SELECT 1 FROM private.evo_store_printful_product_maps m WHERE m.product_id=p.id) FOR SHARE OF p,v;
 IF NOT FOUND THEN RAISE EXCEPTION 'MERCHANT_VARIANT_REQUIRED'; END IF;
 -- A tax rate is country/variant scoped, not currency scoped. Never silently change an existing rate.
 IF EXISTS(SELECT 1 FROM private.evo_store_global_inclusive_tax_rules WHERE country_code=p_country AND variant_id=p_variant_id AND inclusive_rate_percent<>p_rate)
 OR EXISTS(SELECT 1 FROM private.evo_store_global_shipping_rates WHERE country_code=p_country AND currency=p_currency AND flat_shipping<>0)
 OR EXISTS(SELECT 1 FROM private.evo_store_merchant_final_charge_rules WHERE country_code=p_country AND currency=p_currency AND (shipping_tax_amount<>0 OR import_duties_amount<>0))
 THEN RAISE EXCEPTION 'EXISTING_POLICY_CONFLICT'; END IF;
 INSERT INTO private.evo_store_merchant_delivery_eligibility(variant_id,country_code,enabled) VALUES(p_variant_id,p_country,true)
 ON CONFLICT(variant_id,country_code) DO UPDATE SET enabled=true,updated_at=now();
 INSERT INTO private.evo_store_global_inclusive_tax_rules(country_code,variant_id,inclusive_rate_percent,enabled) VALUES(p_country,p_variant_id,p_rate,true)
 ON CONFLICT(country_code,variant_id) DO UPDATE SET enabled=true,updated_at=now();
 INSERT INTO private.evo_store_global_shipping_rates(country_code,currency,flat_shipping,enabled) VALUES(p_country,p_currency,0,true)
 ON CONFLICT(country_code,currency) DO UPDATE SET enabled=true,updated_at=now();
 INSERT INTO private.evo_store_merchant_final_charge_rules(country_code,currency,shipping_tax_amount,import_duties_amount,legal_review_reference,enabled)
 VALUES(p_country,p_currency,0,0,btrim(p_reference),true)
 ON CONFLICT(country_code,currency) DO UPDATE SET enabled=true,legal_review_reference=excluded.legal_review_reference,updated_at=now();
 INSERT INTO private.evo_store_global_financial_clearances(country_code,currency,shipping_tax_reviewed,import_duties_reviewed,merchant_fulfillment_reviewed,payment_currency_reviewed,review_reference,enabled)
 VALUES(p_country,p_currency,true,true,true,true,btrim(p_reference),true)
 ON CONFLICT(country_code,currency) DO UPDATE SET shipping_tax_reviewed=true,import_duties_reviewed=true,merchant_fulfillment_reviewed=true,payment_currency_reviewed=true,review_reference=excluded.review_reference,enabled=true,updated_at=now();
 RETURN true;
END;
$body$;
CREATE FUNCTION public.pause_server_store_market(p_actor uuid,p_country text,p_currency text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.user_roles u JOIN public.roles r ON r.id=u.role_id WHERE u.user_id=p_actor AND r.code IN ('admin','super_admin')) THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('store-market:'||p_country,0));
 UPDATE private.evo_store_global_financial_clearances SET enabled=false,updated_at=now() WHERE country_code=p_country AND currency=p_currency;
 RETURN FOUND;
END;
$body$;
REVOKE ALL ON FUNCTION public.get_server_store_markets(uuid),public.save_server_store_market(uuid,text,text,uuid,numeric,text,boolean),public.pause_server_store_market(uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_server_store_markets(uuid),public.save_server_store_market(uuid,text,text,uuid,numeric,text,boolean),public.pause_server_store_market(uuid,text,text) TO service_role;
COMMIT;
