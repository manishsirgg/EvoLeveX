import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import pg from 'pg'
import {LOCAL_DATABASE,LOCAL_DATABASE_URL,validateDisposableTarget} from './helpers/local-target.mjs'
const {Client}=pg
const migration=new URL('../../supabase/migrations/20261201170000_store_pod_address_lookup_capability.sql',import.meta.url)
const customer1='19000000-0000-4000-8000-000000000001'
const customer2='19000000-0000-4000-8000-000000000002'
const address1='99000000-0000-4000-8000-000000000001'
const address2='99000000-0000-4000-8000-000000000002'
const digest='d'.repeat(64)
const token1='a'.repeat(64)
const token2='b'.repeat(64)
const token3='c'.repeat(64)
const redeem='SELECT * FROM private.redeem_evo_store_pod_address_lookup($1,$2::uuid,$3::uuid,$4)'
function reader(){
 validateDisposableTarget(LOCAL_DATABASE_URL,LOCAL_DATABASE.projectId)
 return new Client({
  host:'127.0.0.1',port:55432,database:'postgres',
  user:'evo_store_pod_quote_reader',password:'disposable-capability-387',
  ssl:false,connectionTimeoutMillis:3000,query_timeout:5000,statement_timeout:5000,
  application_name:'evo-pod-disposable-address-capability-387',
 })
}
function issue(token,customer,address,offset='0 seconds'){
 return 'INSERT INTO private.evo_store_pod_address_lookup_capabilities '+
  '(customer_id,address_id,lookup_digest,token_digest,issued_at,expires_at) VALUES ('+
  "'"+customer+"','"+address+"','"+digest+"',"+
  "pg_catalog.sha256(pg_catalog.convert_to('"+token+"','UTF8')),"+
  "statement_timestamp()+interval '"+offset+"',"+
  "statement_timestamp()+interval '"+offset+"'+interval '45 seconds');"
}
export function registerPodAddressCapability387(serialTest,{psql,query,resetDatabase}){
 serialTest('PR 387: one-time owner-scoped POD address capability denies replay/cross-user access',async()=>{
  await resetDatabase()
  await psql([],await readFile(migration,'utf8'))
  await psql(['-f',new URL('./supabase/tests/fixtures_store_checkout.sql',import.meta.url).pathname])
  await psql([],"CREATE ROLE evo_store_pod_quote_reader LOGIN "+
   "PASSWORD 'disposable-capability-387' NOSUPERUSER NOCREATEDB "+
   "NOCREATEROLE NOINHERIT NOBYPASSRLS; "+
   "GRANT USAGE ON SCHEMA private TO evo_store_pod_quote_reader;")
  assert.equal(query("SELECT has_function_privilege('evo_store_pod_quote_reader','private.redeem_evo_store_pod_address_lookup(text,uuid,uuid,text)','EXECUTE')"),'f')
  assert.equal(query("SELECT has_table_privilege('evo_store_pod_quote_reader','public.addresses','SELECT')"),'f')
  const first=reader()
  const second=reader()
  try{
   await first.connect()
   await second.connect()
   const identity=(await first.query('SELECT current_user,session_user')).rows[0]
   assert.equal(identity.current_user,'evo_store_pod_quote_reader')
   assert.equal(identity.session_user,'evo_store_pod_quote_reader')
   await assert.rejects(first.query(redeem,[token1,customer1,address1,digest]),e=>e.code==='42501')
   await psql([],"GRANT EXECUTE ON FUNCTION "+
    "private.redeem_evo_store_pod_address_lookup(text,uuid,uuid,text) "+
    "TO evo_store_pod_quote_reader;")
   await psql([],issue(token1,customer1,address1))
   assert.equal((await first.query(redeem,[token1,customer2,address1,digest])).rows.length,0)
   assert.equal((await first.query(redeem,[token1,customer1,address2,digest])).rows.length,0)
   assert.equal((await first.query(redeem,[token1,customer1,address1,'e'.repeat(64)])).rows.length,0)
   assert.equal(query('SELECT count(*) FROM private.evo_store_pod_address_lookup_capabilities WHERE consumed_at IS NOT NULL'),'0')
   const found=await first.query(redeem,[token1,customer1,address1,digest])
   assert.equal(found.rows.length,1)
   assert.deepEqual(Object.keys(found.rows[0]).sort(),['city','country','postal_code','state'])
   assert.equal((await first.query(redeem,[token1,customer1,address1,digest])).rows.length,0)
   await assert.rejects(first.query('SELECT * FROM public.addresses LIMIT 1'),e=>e.code==='42501')
   await assert.rejects(first.query('SELECT * FROM private.evo_store_pod_address_lookup_capabilities'),e=>e.code==='42501')
   await assert.rejects(first.query('SET ROLE postgres'),e=>e.code==='42501')
   await psql([],issue(token2,customer1,address1,'-120 seconds'))
   assert.equal((await first.query(redeem,[token2,customer1,address1,digest])).rows.length,0)
   await psql([],issue(token3,customer1,address1))
   const results=await Promise.all([
    first.query(redeem,[token3,customer1,address1,digest]),
    second.query(redeem,[token3,customer1,address1,digest]),
   ])
   assert.equal(results[0].rows.length+results[1].rows.length,1)
   assert.equal(query('SELECT count(*) FROM private.evo_store_pod_address_lookup_capabilities WHERE consumed_at IS NOT NULL'),'2')
  }finally{
   await first.end().catch(()=>{})
   await second.end().catch(()=>{})
  }
 })
}
