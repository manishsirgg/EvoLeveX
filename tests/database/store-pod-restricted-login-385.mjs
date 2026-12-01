import assert from 'node:assert/strict'
import pg from 'pg'
import {readFile} from 'node:fs/promises'
import {LOCAL_DATABASE,LOCAL_DATABASE_URL,validateDisposableTarget} from './helpers/local-target.mjs'
const {Client}=pg
const migration=name=>new URL('../../supabase/migrations/'+name,import.meta.url)
const fixture=new URL('./fixtures/store-pod-restricted-login-385.sql',import.meta.url)
const customer='19000000-0000-4000-8000-000000000001'
const product='49000000-0000-4000-8000-000000000001'
const variant='59000000-0000-4000-8000-000000000001'
const store='aa000000-0000-4000-8000-000000000385'
const map='bb000000-0000-4000-8000-000000000385'
const id='cc000000-0000-4000-8000-000000000385'
const key='dd000000-0000-4000-8000-000000000385'
const worker='ee000000-0000-4000-8000-000000000385'
function login(user,password){
 validateDisposableTarget(LOCAL_DATABASE_URL,LOCAL_DATABASE.projectId)
 return new Client({
  host:'127.0.0.1',port:55432,database:'postgres',user,password,ssl:false,
  connectionTimeoutMillis:3000,query_timeout:5000,statement_timeout:5000,
  application_name:'evo-pod-disposable-login-385',
 })
}
async function denied(client,sql,params){
 await assert.rejects(client.query(sql,params),
  error=>error?.code==='42501' || error?.code==='42P01')
}
export function registerPodRestrictedLogin385(serialTest,{psql,query,resetDatabase}){
 serialTest('PR 385: dedicated POD logins are isolated by real PostgreSQL privileges',async()=>{
  await resetDatabase()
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
  await psql(['-f',new URL('./supabase/tests/fixtures_store_checkout.sql',import.meta.url).pathname])
  await psql([],'INSERT INTO private.evo_store_printful_stores (id,external_store_id,display_name,sync_enabled) '+
   "VALUES ('"+store+"','385000','Disposable login test',true);"+
   'INSERT INTO private.evo_store_printful_product_maps (id,store_id,product_id,sync_product_id,sync_state) '+
   "VALUES ('"+map+"','"+store+"','"+product+"','385100','synced');"+
   'INSERT INTO private.evo_store_printful_variant_maps '+
   '(product_map_id,product_id,variant_id,sync_variant_id,catalog_variant_id,sync_state) '+
   "VALUES ('"+map+"','"+product+"','"+variant+"','385001','385002','synced');")
  await psql([],await readFile(fixture,'utf8'))
  for(const role of ['evo_store_pod_quote_reader','evo_store_pod_quote_writer']){
   assert.equal(query("SELECT rolcanlogin::text||':'||rolbypassrls::text||':'||rolsuper::text FROM pg_roles WHERE rolname='"+role+"'"),'true:false:false')
  }
  let reader,writer
  try{
   reader=login('evo_store_pod_quote_reader','disposable-pod-reader-385')
   writer=login('evo_store_pod_quote_writer','disposable-pod-writer-385')
   await reader.connect()
   await writer.connect()
   for(const [client,role] of [[reader,'evo_store_pod_quote_reader'],
    [writer,'evo_store_pod_quote_writer']]){
    const identity=(await client.query('SELECT current_user,session_user')).rows[0]
    assert.equal(identity.current_user,role)
    assert.equal(identity.session_user,role)
    await denied(client,role==='evo_store_pod_quote_reader'
     ?'SET ROLE evo_store_pod_quote_writer'
     :'SET ROLE evo_store_pod_quote_reader')
    await denied(client,'SET SESSION AUTHORIZATION postgres')
   }
   assert.equal((await reader.query(
    'SELECT count(*)::integer AS n FROM private.evo_store_printful_variant_maps')).rows[0].n,1)
   await denied(reader,'INSERT INTO private.evo_store_pod_quote_snapshots DEFAULT VALUES')
   await denied(reader,'SELECT id FROM private.evo_store_pod_quote_snapshots')
   await denied(reader,'SELECT * FROM public.addresses LIMIT 1')
   await denied(writer,'SELECT * FROM private.evo_store_printful_variant_maps LIMIT 1')
   await denied(writer,'SELECT * FROM public.addresses LIMIT 1')
   await denied(writer,'UPDATE private.evo_store_pod_quote_snapshots SET status=status WHERE false')
   const insertHeader='INSERT INTO private.evo_store_pod_quote_snapshots '+
    '(id,customer_id,idempotency_key,printful_store_id,currency,destination_country,'+
    'destination_digest,subtotal,shipping_total,tax_total,provider_shipping_option,'+
    'provider_quote_observed_at,expires_at) VALUES '+
    "('"+id+"','"+customer+"','"+key+"','"+store+"','USD','US','"+
    'a'.repeat(64)+"',10.25,5,0,'STANDARD',statement_timestamp(),"+
    "statement_timestamp()+interval '5 minutes') RETURNING id"
   const insertLine='INSERT INTO private.evo_store_pod_quote_lines '+
    '(quote_id,printful_store_id,line_number,product_map_id,product_id,variant_id,'+
    'sync_variant_id,catalog_variant_id,quantity,sku,unit_price) VALUES '+
    "('"+id+"','"+store+"',1,'"+map+"','"+product+"','"+variant+
    "','385001','385002',1,'RESERVATION-1',10.25)"
   const insertConsumption='INSERT INTO private.evo_store_pod_intent_consumptions '+
    '(quote_id,customer_id,idempotency_key,worker_id,nonce,quote_digest,'+
    'proof_digest,proof_issued_at,proof_expires_at) VALUES '+
    "('"+id+"','"+customer+"','"+key+"','"+worker+"','"+
    'b'.repeat(32)+"','"+'c'.repeat(64)+"','"+'d'.repeat(64)+
    "',statement_timestamp(),statement_timestamp()+interval '40 seconds')"
   // Missing consumption must abort the entire transaction, even with correct
   // narrow INSERT grants and a mapped product line.
   await writer.query('BEGIN')
   await writer.query(insertHeader)
   await writer.query(insertLine)
   await assert.rejects(writer.query('SET CONSTRAINTS ALL IMMEDIATE'),
    error=>error?.message?.includes('STORE_POD_QUOTE_SIGNED_INTENT_REQUIRED'))
   await writer.query('ROLLBACK')
   assert.equal(query('SELECT count(*) FROM private.evo_store_pod_quote_snapshots'),'0')

   // Same dedicated login can commit only quote+line+matching ledger together.
   await writer.query('BEGIN')
   await writer.query(insertHeader)
   await writer.query(insertLine)
   await writer.query(insertConsumption)
   await writer.query('SET CONSTRAINTS ALL IMMEDIATE')
   await writer.query('COMMIT')
   assert.equal(query('SELECT count(*) FROM private.evo_store_pod_quote_snapshots'),'1')
   assert.equal(query('SELECT count(*) FROM private.evo_store_pod_intent_consumptions'),'1')
   assert.equal(query('SELECT payment_ready::text||':'||fulfillment_ready::text FROM private.evo_store_pod_quote_snapshots'),'false:false')
  }finally{
   if(reader)await reader.end().catch(()=>{})
   if(writer)await writer.end().catch(()=>{})
  }
 })
}
