import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const migration=name=>new URL('../../supabase/migrations/'+name,import.meta.url)
const fixtures=new URL('./supabase/tests/fixtures_store_checkout.sql',import.meta.url)
const customer='19000000-0000-4000-8000-000000000001'
const product='49000000-0000-4000-8000-000000000001'
const variant='59000000-0000-4000-8000-000000000001'
const store='aa000000-0000-4000-8000-000000000383'
const productMap='bb000000-0000-4000-8000-000000000383'
const worker='ee000000-0000-4000-8000-000000000383'
const nonce='a'.repeat(32)
const digest='b'.repeat(64)
const quote=(id,key)=>'INSERT INTO private.evo_store_pod_quote_snapshots '+
 '(id,customer_id,idempotency_key,printful_store_id,currency,destination_country,destination_digest,'+
 'subtotal,shipping_total,tax_total,provider_shipping_option,provider_quote_observed_at,expires_at) '+
 "VALUES ('"+id+"','"+customer+"','"+key+"','"+store+"','USD','US','"+digest+
 "',10.25,5.00,0.00,'STANDARD',statement_timestamp(),statement_timestamp()+interval '5 minutes');"
const line=id=>'INSERT INTO private.evo_store_pod_quote_lines '+
 '(quote_id,printful_store_id,line_number,product_map_id,product_id,variant_id,'+
 'sync_variant_id,catalog_variant_id,quantity,sku,unit_price) VALUES ('+
 "'"+id+"','"+store+"',1,'"+productMap+"','"+product+"','"+variant+
 "','383001','383002',1,'RESERVATION-1',10.25);"
const consumption=(id,key,usedNonce=nonce)=>'INSERT INTO private.evo_store_pod_intent_consumptions '+
 '(quote_id,customer_id,idempotency_key,worker_id,nonce,quote_digest,proof_digest,proof_issued_at,proof_expires_at) VALUES ('+
 "'"+id+"','"+customer+"','"+key+"','"+worker+"','"+usedNonce+"','"+
 'c'.repeat(64)+"','"+'d'.repeat(64)+
 "',statement_timestamp(),statement_timestamp()+interval '40 seconds');"

export function registerPodAtomicDatabase383(serialTest,{psql,query,resetDatabase}){
 serialTest('PR 383: disposable POD signed quote guards enforce atomic single use',async()=>{
  await resetDatabase()
  // Test-only clone of the production currency whitelist helper.
  await psql([],"CREATE OR REPLACE FUNCTION private.evo_store_currency_supported(p_currency text) "+
   "RETURNS boolean LANGUAGE sql IMMUTABLE STRICT SET search_path = '' AS $$ "+
   "SELECT p_currency IN ('USD','EUR','GBP','INR','CAD','AUD','NZD','SGD','AED','JPY'); $$;")
  for(const name of [
   '20261009050000_evo_store_printful_mapping_foundation.sql',
   '20261109100000_store_pod_quote_foundation.sql',
   '20261109210000_store_pod_quote_integrity.sql',
   '20261110210000_store_pod_intent_consumption_foundation.sql',
   '20261201140000_store_pod_quote_signed_intent_required.sql',
  ])await psql([],await readFile(migration(name),'utf8'))
  await psql(['-f',fixtures.pathname])
  await psql([],'INSERT INTO private.evo_store_printful_stores (id,external_store_id,display_name,sync_enabled) '+
   "VALUES ('"+store+"','383000','Disposable POD Quote Test',true);"+
   'INSERT INTO private.evo_store_printful_product_maps (id,store_id,product_id,sync_product_id,sync_state) '+
   "VALUES ('"+productMap+"','"+store+"','"+product+"','383100','synced');"+
   'INSERT INTO private.evo_store_printful_variant_maps '+
   '(product_map_id,product_id,variant_id,sync_variant_id,catalog_variant_id,sync_state) '+
   "VALUES ('"+productMap+"','"+product+"','"+variant+"','383001','383002','synced');")
  assert.equal(query("SELECT tgenabled FROM pg_trigger WHERE tgname='evo_store_pod_quote_signed_intent_required'"),'O')
  const id1='cc000000-0000-4000-8000-000000000383'
  const key1='dd000000-0000-4000-8000-000000000383'
  await assert.rejects(psql([],'BEGIN;'+quote(id1,key1)+line(id1)+
   'SET CONSTRAINTS ALL IMMEDIATE; COMMIT;',{capture:true}),/STORE_POD_QUOTE_SIGNED_INTENT_REQUIRED/)
  assert.equal(query("SELECT count(*) FROM private.evo_store_pod_quote_snapshots WHERE id='"+id1+"'"),'0')
  assert.equal(query('SELECT count(*) FROM private.evo_store_pod_intent_consumptions'),'0')
  await psql([],'BEGIN;'+quote(id1,key1)+line(id1)+consumption(id1,key1)+
   'SET CONSTRAINTS ALL IMMEDIATE; COMMIT;')
  assert.equal(query("SELECT count(*) FROM private.evo_store_pod_quote_snapshots WHERE id='"+id1+"'"),'1')
  assert.equal(query("SELECT count(*) FROM private.evo_store_pod_intent_consumptions WHERE quote_id='"+id1+"'"),'1')
  assert.equal(query("SELECT payment_ready::text||':'||fulfillment_ready::text FROM private.evo_store_pod_quote_snapshots WHERE id='"+id1+"'"),'false:false')
  const id2='cc000000-0000-4000-8000-000000000384'
  const key2='dd000000-0000-4000-8000-000000000384'
  await assert.rejects(psql([],'BEGIN;'+quote(id2,key2)+line(id2)+consumption(id2,key2)+
   'SET CONSTRAINTS ALL IMMEDIATE; COMMIT;',{capture:true}),/evo_store_pod_intent_nonce_once|duplicate key value/)
  assert.equal(query("SELECT count(*) FROM private.evo_store_pod_quote_snapshots WHERE id='"+id2+"'"),'0')
  assert.equal(query('SELECT count(*) FROM private.evo_store_pod_intent_consumptions'),'1')
  await assert.rejects(psql([],consumption(id1,key1,'f'.repeat(32)),{capture:true}),/evo_store_pod_intent_quote_once|duplicate key value/)
  await assert.rejects(psql([],"DELETE FROM private.evo_store_pod_intent_consumptions WHERE quote_id='"+id1+"';",{capture:true}),/STORE_POD_INTENT_CONSUMPTION_IMMUTABLE/)
  assert.equal(query('SELECT count(*) FROM private.evo_store_pod_intent_consumptions'),'1')
 })
}
