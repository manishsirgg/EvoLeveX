import assert from 'node:assert/strict'
import {createHash,createHmac,randomBytes} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import pg from 'pg'
import {LOCAL_DATABASE,LOCAL_DATABASE_URL,validateDisposableTarget} from './helpers/local-target.mjs'
const {Client}=pg
const schema=new URL('../../supabase/migrations/20261201170000_store_pod_address_lookup_capability.sql',import.meta.url)
const fixture=new URL('./fixtures/store-pod-issuer-signed-authorization-392.sql',import.meta.url)
const customer='19000000-0000-4000-8000-000000000001'
const other='19000000-0000-4000-8000-000000000002'
const address='99000000-0000-4000-8000-000000000001'
const digest='d'.repeat(64)
const SECRET=Buffer.alloc(32,0xab)
const issue='SELECT private.issue_evo_store_pod_address_test_signed($1::uuid,$2::uuid,$3::text,$4::bytea,$5::text,$6::bigint,$7::bytea) AS id'
const redeem='SELECT * FROM private.redeem_evo_store_pod_address_lookup($1,$2::uuid,$3::uuid,$4)'
function session(user,password){
 validateDisposableTarget(LOCAL_DATABASE_URL,LOCAL_DATABASE.projectId)
 return new Client({host:'127.0.0.1',port:55432,database:'postgres',
  user,password,ssl:false,connectionTimeoutMillis:3000,
  statement_timeout:5000,query_timeout:5000,
  application_name:'evo-store-disposable-signed-issuer-392'})
}
function ticket({customerId=customer,addressId=address,lookupDigest=digest,
 token=randomBytes(32).toString('hex'),nonce=randomBytes(16).toString('hex'),
 issuedAt=Math.floor(Date.now()/1000)}={}){
 const hash=createHash('sha256').update(token,'ascii').digest()
 const message=['EVO-POD-ADDRESS-ISSUE-v1',customerId,addressId,lookupDigest,
  hash.toString('hex'),nonce,String(issuedAt)].join('|')
 const mac=createHmac('sha256',SECRET).update(message,'utf8').digest()
 return {params:[customerId,addressId,lookupDigest,hash,nonce,issuedAt,mac],token}
}
async function denial(client,sql,params,code='42501'){
 await assert.rejects(client.query(sql,params),error=>error?.code===code)
}
export function registerStorePodSignedIssuance392(serialTest,{psql,query,resetDatabase}){
 serialTest('PR 392: disposable issuer cannot forge capabilities without independently signed authorization',async()=>{
  await resetDatabase()
  await psql([],await readFile(schema,'utf8'))
  await psql(['-1','-f',new URL('./supabase/tests/fixtures_store_checkout.sql',import.meta.url).pathname])
  await psql([],await readFile(fixture,'utf8'))
  assert.equal(query("SELECT has_table_privilege('evo_store_pod_lookup_issuer','private.evo_store_pod_address_lookup_capabilities','INSERT')"),'f')
  assert.equal(query("SELECT has_table_privilege('evo_store_pod_lookup_issuer','public.addresses','SELECT')"),'f')
  assert.equal(query("SELECT has_table_privilege('evo_store_pod_lookup_issuer','private.evo_store_pod_issuer_test_keys','SELECT')"),'f')
  assert.equal(query("SELECT has_function_privilege('authenticated','private.issue_evo_store_pod_address_test_signed(uuid,uuid,text,bytea,text,bigint,bytea)','EXECUTE')"),'f')
  let issuer,reader
  try{
   issuer=session('evo_store_pod_lookup_issuer','disposable-signed-issuer-392')
   reader=session('evo_store_pod_quote_reader','disposable-signed-reader-392')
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
   await denial(issuer,'SELECT * FROM private.evo_store_pod_issuer_test_keys LIMIT 1',[])
   await denial(reader,issue,valid.params)
   await denial(issuer,'SET ROLE evo_store_pod_quote_reader',[])
   await denial(reader,'SET ROLE evo_store_pod_lookup_issuer',[])
   await denial(issuer,issue,[...valid.params.slice(0,6),Buffer.alloc(32)])
   await denial(issuer,issue,[other,...valid.params.slice(1)])
   await denial(issuer,issue,[...valid.params.slice(0,2),'e'.repeat(64),...valid.params.slice(3)])
   await denial(issuer,issue,[...valid.params.slice(0,5),valid.params[5]-100,valid.params[6]])
   assert.equal(query('SELECT count(*) FROM private.evo_store_pod_address_lookup_capabilities'),'0')
   const issued=await issuer.query(issue,valid.params)
   assert.equal(typeof issued.rows[0].id,'string')
   assert.equal(query('SELECT count(*) FROM private.evo_store_pod_issuer_test_nonces'),'1')
   await denial(issuer,issue,valid.params,'23505')
   const wrongOwned=ticket({customerId:other})
   await denial(issuer,issue,wrongOwned.params)
   assert.equal(query('SELECT count(*) FROM private.evo_store_pod_issuer_test_nonces'),'1')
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
