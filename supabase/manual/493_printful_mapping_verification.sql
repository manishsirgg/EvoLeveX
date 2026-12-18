-- Record provider mapping evidence for inactive drafts only, without publication or fulfilment writes.
BEGIN;
CREATE FUNCTION public.get_server_printful_mapping_status(p_actor uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE result jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.user_roles u JOIN public.roles r ON r.id=u.role_id WHERE u.user_id=p_actor AND r.code IN ('admin','super_admin')) THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.name),'[]'::jsonb) INTO result
 FROM (
  SELECT p.id AS product_id,p.name,p.publication_status,p.is_active,m.sync_product_id,m.sync_state,m.last_synced_at,
   (SELECT count(*) FROM private.evo_store_printful_variant_maps v WHERE v.product_map_id=m.id) AS mapped,
   (SELECT count(*) FROM private.evo_store_printful_variant_maps v WHERE v.product_map_id=m.id AND v.sync_state='synced') AS synced,
   (SELECT count(*) FROM public.evo_store_variants v WHERE v.product_id=p.id) AS total
  FROM private.evo_store_printful_product_maps m
  JOIN private.evo_store_printful_stores s ON s.id=m.store_id
  JOIN public.evo_store_products p ON p.id=m.product_id
  WHERE s.external_store_id='18878485'
 ) x;
 RETURN result;
END;
$body$;
CREATE FUNCTION public.verify_server_printful_mapping(p_actor uuid,p_product_id uuid,p_sync_product_id text,p_evidence jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE map_id uuid; expected integer; matched integer;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.user_roles u JOIN public.roles r ON r.id=u.role_id WHERE u.user_id=p_actor AND r.code IN ('admin','super_admin')) THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;
 IF p_evidence IS NULL OR jsonb_typeof(p_evidence)<>'array' THEN RAISE EXCEPTION 'INVALID_EVIDENCE'; END IF;
 expected:=jsonb_array_length(p_evidence);
 IF expected NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'INVALID_EVIDENCE'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_to_recordset(p_evidence) e(sync_variant_id text,catalog_variant_id text,sku text)
 WHERE e.sync_variant_id IS NULL OR e.catalog_variant_id IS NULL OR e.sku IS NULL OR e.sync_variant_id !~ '^[1-9][0-9]{0,15}$' OR e.catalog_variant_id !~ '^[1-9][0-9]{0,15}$' OR e.sku !~ '^[A-Z0-9][A-Z0-9._/-]{0,62}$') THEN RAISE EXCEPTION 'INVALID_EVIDENCE'; END IF;
 IF (SELECT count(DISTINCT e.sync_variant_id) FROM jsonb_to_recordset(p_evidence) e(sync_variant_id text))<>expected OR
    (SELECT count(DISTINCT e.sku) FROM jsonb_to_recordset(p_evidence) e(sku text))<>expected THEN RAISE EXCEPTION 'DUPLICATE_EVIDENCE'; END IF;
 PERFORM 1 FROM public.evo_store_products p WHERE p.id=p_product_id AND p.publication_status='draft' AND NOT p.is_active FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'INACTIVE_DRAFT_REQUIRED'; END IF;
 SELECT m.id INTO map_id FROM private.evo_store_printful_product_maps m
 JOIN private.evo_store_printful_stores s ON s.id=m.store_id
 WHERE m.product_id=p_product_id AND m.sync_product_id=p_sync_product_id AND s.external_store_id='18878485' AND m.sync_state<>'disabled' FOR UPDATE OF m,s;
 IF map_id IS NULL THEN RAISE EXCEPTION 'MAPPING_UNAVAILABLE'; END IF;
 PERFORM 1 FROM public.evo_store_variants v WHERE v.product_id=p_product_id FOR UPDATE;
 PERFORM 1 FROM private.evo_store_printful_variant_maps v WHERE v.product_map_id=map_id FOR UPDATE;
 IF (SELECT count(*) FROM public.evo_store_variants v WHERE v.product_id=p_product_id)<>expected OR
    (SELECT count(*) FROM private.evo_store_printful_variant_maps v WHERE v.product_map_id=map_id)<>expected THEN RAISE EXCEPTION 'MAPPING_COUNT_MISMATCH'; END IF;
 SELECT count(*) INTO matched FROM jsonb_to_recordset(p_evidence) e(sync_variant_id text,catalog_variant_id text,sku text)
 JOIN private.evo_store_printful_variant_maps vm ON vm.product_map_id=map_id AND vm.product_id=p_product_id AND vm.sync_variant_id=e.sync_variant_id AND vm.catalog_variant_id=e.catalog_variant_id AND vm.sync_state<>'disabled'
 JOIN public.evo_store_variants v ON v.id=vm.variant_id AND v.product_id=p_product_id AND NOT v.is_active AND v.sku=e.sku;
 IF matched<>expected THEN RAISE EXCEPTION 'MAPPING_EVIDENCE_MISMATCH'; END IF;
 UPDATE private.evo_store_printful_variant_maps SET sync_state='synced',last_synced_at=now(),updated_at=now() WHERE product_map_id=map_id;
 UPDATE private.evo_store_printful_product_maps SET sync_state='synced',last_synced_at=now(),updated_at=now() WHERE id=map_id;
 RETURN jsonb_build_object('verified',true,'variants',matched);
END;
$body$;
REVOKE ALL ON FUNCTION public.get_server_printful_mapping_status(uuid),public.verify_server_printful_mapping(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_server_printful_mapping_status(uuid),public.verify_server_printful_mapping(uuid,uuid,text,jsonb) TO service_role;
COMMIT;
