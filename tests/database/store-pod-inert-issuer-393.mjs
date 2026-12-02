import assert from 'node:assert/strict'
import {createHash,createHmac,randomBytes} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import pg from 'pg'
import {LOCAL_DATABASE,LOCAL_DATABASE_URL,validateDisposableTarget} from './helpers/local-target.mjs'
const {Client}=pg
const schema=new URL('../../supabase/migrations/20261201170000_store_pod_address_lookup_capability.sql',import.meta.url)
const foundation=new URL('../../supabase/migrations/20261202100000_store_pod_signed_issuance_foundation.sql',import.meta.url)
const fixture=new URL('./fixtures/store-pod-inert-issuer-393.sql',import.meta.url)
const customer='19000000-0000-4000-8000-000000000001'
const other='19000000-0000-4000-8000-000000000002'
const address='99000000-0000-4000-8000-000000000001'
const digest='d'.repeat(64)
const SECRET=Buffer.alloc(32,0xab)
const issue='SELECT private.issue_evo_store_pod_address_authorized($1::text,$2::uuid,$3::uuid,$4::text,$5::bytea,$6::text,$7::bigint,$8::bytea) AS id'
const redeem='SELECT * FROM private.redeem_evo_store_pod_address_lookup($1,$2::uuid,$3::uuid,$4)'
function session(user,password){
 validateDisposableTarget(LOCAL_DATABASE_URL,LOCAL_DATABASE.projectId)
 return new Client({host:'127.0.0.1',port:55432,database:'postgres',
  user,password,ssl:false,connectionTimeoutMillis:3000,
  statement_timeout:5000,query_timeout:5000,
  application_name:'evo-store-disposable-issuer-393'})
}
function ticket({customerId=customer,addressId=address,lookupDigest=digest,
 token=randomBytes(32).toString('hex'),nonce=randomBytes(16).toString('hex'),
 issuedAt=Math.floor(Date.now()/1000)}={}){
 const hash=createHash('sha256').update(token,'ascii').digest()
 const message=['EVO-POD-ADDRESS-ISSUE-v1','test-v1',customerId,addressId,lookupDigest,
  hash.toString('hex'),nonce,String(issuedAt)].join('|')
 const mac=createHmac('sha256',SECRET).update(message,'utf8').digest()
 return {params:['test-v1',customerId,addressId,lookupDigest,hash,nonce,issuedAt,mac],token}
}
async function denial(client,sql,params,code='42501'){
 await assert.rejects(client.query(sql,params),error=>error?.code===code)
}
export function registerStorePodInertSignedIssuance393(serialTest,{psql,query,resetDatabase}){
 serialTest('PR 393: inert production issuance foundation rejects unauthorized and signed forgery',async()=>{
  await resetDatabase()
  await psql([],'CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;')
  await psql([],await readFile(schema,'utf8'))
  await psql([],await readFile(foundation,'utf8'))
  await psql(['-1','-f',new URL('./supabase/tests/fixtures_store_checkout.sql',import.meta.url).pathname])
  await psql([],await readFile(fixture,'utf8'))
  assert.equal(query("SELECT has_table_privilege('evo_store_pod_lookup_issuer','private.evo_store_pod_address_lookup_capabilities','INSERT')"),'f')
  assert.equal(query("SELECT has_table_privilege('evo_store_pod_lookup_issuer','public.addresses','SELECT')"),'f')
  assert.equal(query("SELECT has_table_privilege('evo_store_pod_lookup_issuer','private.evo_store_pod_issuer_signing_keys','SELECT')"),'f')
  assert.equal(query("SELECT has_function_privilege('authenticated','private.issue_evo_store_pod_address_authorized(text,uuid,uuid,text,bytea,text,bigint,bytea)','EXECUTE')"),'f')
  assert.equal(query('SELECT count(*) FROM private.evo_store_pod_issuer_signing_keys'),'0')
  assert.equal(query("SELECT has_function_privilege('evo_store_pod_lookup_issuer','private.issue_evo_store_pod_address_authorized(text,uuid,uuid,text,bytea,text,bigint,bytea)','EXECUTE')"),'f')
  let issuer,reader
  try{
   issuer=session('evo_store_pod_lookup_issuer','disposable-issuer-393')
   reader=session('evo_store_pod_quote_reader','disposable-reader-393')
   await issuer.connect()
   await reader.connect()
   for(const [client,user] of [[issuer,'evo_store_pod_lookup_issuer'],
    [reader,'evo_store_pod_quote_reader']]){
    const row=(await client.query('SELECT current_user,session_user')).rows[0]
    assert.equal(row.current_user,user)
    assert.equal(row.session_user,user)
   }
   const valid=ticket()
   await denial(issuer,'INSERT INTO private.evo_store_pod_address_lookup_capabilities DEFAULT VALUES',[])
   await denial(issuer,'SELECT * FROM public.addresses LIMIT 1',[])
   await denial(issuer,'SELECT * FROM private.evo_store_pod_issuer_signing_keys LIMIT 1',[])
   await denial(reader,issue,valid.params)
   await denial(issuer,issue,valid.params)
   // Opt-in happens only inside this disposable DB. Never migrate keys/grants.
   await psql([],"INSERT INTO private.evo_store_pod_issuer_signing_keys(key_id,key_material,enabled) VALUES ('test-v1',decode(repeat('ab',32),'hex'),true);")
   await psql([],"GRANT EXECUTE ON FUNCTION private.issue_evo_store_pod_address_authorized(text,uuid,uuid,text,bytea,text,bigint,bytea) TO evo_store_pod_lookup_issuer;")
   await denial(issuer,'SET ROLE evo_store_pod_quote_reader',[])
   await denial(reader,'SET ROLE evo_store_pod_lookup_issuer',[])
   await denial(issuer,issue,[...valid.params.slice(0,7),Buffer.alloc(32)])
   await denial(issuer,issue,[valid.params[0],other,...valid.params.slice(2)])
   await denial(issuer,issue,[...valid.params.slice(0,3),'e'.repeat(64),...valid.params.slice(4)])
   await denial(issuer,issue,[...valid.params.slice(0,6),valid.params[6]-100,valid.params[7]])
   assert.equal(query('SELECT count(*) FROM private.evo_store_pod_address_lookup_capabilities'),'0')
   const issued=await issuer.query(issue,valid.params)
   assert.equal(typeof issued.rows[0].id,'string')
   assert.equal(query('SELECT count(*) FROM private.evo_store_pod_issuer_authorization_nonces'),'1')
   await denial(issuer,issue,valid.params,'23505')
   const wrongOwned=ticket({customerId:other})
   await denial(issuer,issue,wrongOwned.params)
   assert.equal(query('SELECT count(*) FROM private.evo_store_pod_issuer_authorization_nonces'),'1')
   assert.equal((await reader.query(redeem,[valid.token,other,address,digest])).rows.length,0)
   const found=await reader.query(redeem,[valid.token,customer,address,digest])
   assert.equal(found.rows.length,1)
   assert.deepEqual(Object.keys(found.rows[0]).sort(),['city','country','postal_code','state'])
   assert.equal((await reader.query(redeem,[valid.token,customer,address,digest])).rows.length,0)
   assert.equal(query('SELECT count(*) FROM private.evo_store_pod_address_lookup_capabilities WHERE consumed_at IS NOT NULL'),'1')
  }finally{
   if(issuer)await issuer.end().catch(()=>{})
   if(reader)await reader.end().catch(()=>{})
  }
 })
}
