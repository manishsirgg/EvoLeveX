import assert from 'node:assert/strict'
import {createHash,randomBytes} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import pg from 'pg'
import {LOCAL_DATABASE,LOCAL_DATABASE_URL,validateDisposableTarget} from './helpers/local-target.mjs'

const {Client}=pg
const migration=new URL('../../supabase/migrations/20261201170000_store_pod_address_lookup_capability.sql',import.meta.url)
const grants=new URL('./fixtures/store-pod-issuer-reader-handoff-391.sql',import.meta.url)
const customer='19000000-0000-4000-8000-000000000001'
const other='19000000-0000-4000-8000-000000000002'
const address='99000000-0000-4000-8000-000000000001'
const otherAddress='99000000-0000-4000-8000-000000000002'
const digest='d'.repeat(64)
const issueSql='INSERT INTO private.evo_store_pod_address_lookup_capabilities '+
 '(customer_id,address_id,lookup_digest,token_digest,expires_at) '+
 'SELECT a.user_id,a.id,$3::text,$4::bytea,'+
 "statement_timestamp()+interval '45 seconds' "+
 'FROM public.addresses a '+
 'WHERE a.id=$2::uuid AND a.user_id=$1::uuid RETURNING id'
const redeemSql='SELECT * FROM private.redeem_evo_store_pod_address_lookup($1,$2::uuid,$3::uuid,$4)'
function login(role,password){
 validateDisposableTarget(LOCAL_DATABASE_URL,LOCAL_DATABASE.projectId)
 return new Client({host:'127.0.0.1',port:55432,database:'postgres',
  user:role,password,ssl:false,connectionTimeoutMillis:3000,
  query_timeout:5000,statement_timeout:5000,
  application_name:'evo-pod-disposable-handoff-391'})
}
async function expectDenied(client,sql,params=[]){
 await assert.rejects(client.query(sql,params),err=>err?.code==='42501')
}
export function registerPodIssuerReaderHandoff391(serialTest,{psql,query,resetDatabase}){
 serialTest('PR 391: actual isolated issuer/reader logins enforce owned one-time address handoff',async()=>{
  await resetDatabase()
  await psql([],await readFile(migration,'utf8'))
  await psql(['-1','-f',new URL('./supabase/tests/fixtures_store_checkout.sql',import.meta.url).pathname])
  await psql([],await readFile(grants,'utf8'))
  assert.equal(query("SELECT count(*) FROM pg_roles WHERE rolname IN ('evo_store_pod_lookup_issuer','evo_store_pod_quote_reader')"),'2')
  assert.equal(query("SELECT has_function_privilege('evo_store_pod_lookup_issuer','private.redeem_evo_store_pod_address_lookup(text,uuid,uuid,text)','EXECUTE')"),'f')
  assert.equal(query("SELECT has_table_privilege('evo_store_pod_quote_reader','public.addresses','SELECT')"),'f')
  let issuer,reader
  try{
   issuer=login('evo_store_pod_lookup_issuer','disposable-issuer-391')
   reader=login('evo_store_pod_quote_reader','disposable-reader-391')
   await issuer.connect()
   await reader.connect()
   for(const [client,role] of [[issuer,'evo_store_pod_lookup_issuer'],
    [reader,'evo_store_pod_quote_reader']]){
    const {rows}=await client.query('SELECT current_user,session_user')
    assert.equal(rows[0].current_user,role)
    assert.equal(rows[0].session_user,role)
    assert.equal((await client.query('SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user')).rows[0].rolsuper,false)
    await expectDenied(client,'SET SESSION AUTHORIZATION postgres')
   }
   await expectDenied(issuer,'SET ROLE evo_store_pod_quote_reader')
   await expectDenied(reader,'SET ROLE evo_store_pod_lookup_issuer')
   await expectDenied(reader,'SELECT * FROM public.addresses LIMIT 1')
   await expectDenied(reader,'SELECT * FROM private.evo_store_pod_address_lookup_capabilities LIMIT 1')
   await expectDenied(issuer,redeemSql,['a'.repeat(64),customer,address,digest])
   await expectDenied(reader,issueSql,[customer,address,digest,Buffer.alloc(32)])
   const token=randomBytes(32).toString('hex')
   const hash=createHash('sha256').update(token,'ascii').digest()
   assert.equal(hash.length,32)
   const foreign=await issuer.query(issueSql,[other,address,digest,randomBytes(32)])
   assert.equal(foreign.rowCount,0)
   assert.equal(query('SELECT count(*) FROM private.evo_store_pod_address_lookup_capabilities'),'0')
   const issued=await issuer.query(issueSql,[customer,address,digest,hash])
   assert.equal(issued.rowCount,1)
   assert.equal(typeof issued.rows[0].id,'string')
   assert.equal((await reader.query(redeemSql,[token,other,address,digest])).rows.length,0)
   assert.equal((await reader.query(redeemSql,[token,customer,otherAddress,digest])).rows.length,0)
   assert.equal((await reader.query(redeemSql,[token,customer,address,'f'.repeat(64)])).rows.length,0)
   assert.equal((await reader.query(redeemSql,['a'.repeat(64),customer,address,digest])).rows.length,0)
   assert.equal(query('SELECT count(*) FROM private.evo_store_pod_address_lookup_capabilities WHERE consumed_at IS NOT NULL'),'0')
   const found=await reader.query(redeemSql,[token,customer,address,digest])
   assert.equal(found.rows.length,1)
   assert.deepEqual(Object.keys(found.rows[0]).sort(),['city','country','postal_code','state'])
   assert.equal((await reader.query(redeemSql,[token,customer,address,digest])).rows.length,0)
   assert.equal(query('SELECT count(*) FROM private.evo_store_pod_address_lookup_capabilities WHERE consumed_at IS NOT NULL'),'1')
   await expectDenied(issuer,'UPDATE public.addresses SET city=city WHERE false')
   await expectDenied(reader,'UPDATE private.evo_store_pod_address_lookup_capabilities SET consumed_at=consumed_at WHERE false')
  }finally{
   if(issuer)await issuer.end().catch(()=>{})
   if(reader)await reader.end().catch(()=>{})
  }
 })
}
