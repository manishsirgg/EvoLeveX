import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {authenticatePodLookupCustomer}
 from '../src/lib/printful/pod-customer-session-verifier.ts'

const customerId='a1000000-0000-4000-8000-000000000001'
const otherId='a1000000-0000-4000-8000-000000000002'
const input={customerId,addressId:'a1000000-0000-4000-8000-000000000003',
 currency:'USD',items:[{variantId:'a1000000-0000-4000-8000-000000000004',quantity:1}]}
const token='auth-access-token-opaque-test-value'
const success={getUser:async()=>({data:{user:{id:customerId}},error:null})}

test('POD customer identity derives only from verified Supabase getUser()',async()=>{
 const verified=await authenticatePodLookupCustomer(token,input,success)
 assert.equal(verified.customerId,customerId)
 assert.ok(Object.isFrozen(verified))
})
test('wrong customer, absent user, auth error, and network error fail closed',async()=>{
 for(const auth of [
  {getUser:async()=>({data:{user:{id:otherId}},error:null})},
  {getUser:async()=>({data:{user:null},error:null})},
  {getUser:async()=>({data:{user:{id:customerId}},error:{message:'invalid'}})},
  {getUser:async()=>{throw new Error('network details must not escape')}},
  {getUser:async()=>({data:null,error:null})},
 ])await assert.rejects(
  authenticatePodLookupCustomer(token,input,auth),
  {message:'STORE_POD_CUSTOMER_AUTH_DENIED'},
 )
})
test('invalid token or client-supplied customer ID rejects before remote auth',async()=>{
 let calls=0
 const auth={getUser:async()=>{calls++;return {data:{user:{id:customerId}},error:null}}}
 for(const t of ['', 'short', 'bad token with spaces','x'.repeat(8193)]){
  await assert.rejects(authenticatePodLookupCustomer(t,input,auth),
   /STORE_POD_CUSTOMER_AUTH_DENIED/)
 }
 await assert.rejects(authenticatePodLookupCustomer(token,{...input,customerId:'bad'},auth),
  /STORE_POD_CUSTOMER_AUTH_DENIED/)
 assert.equal(calls,0)
})
test('server-only issuer calls live auth before any capability insertion',async()=>{
 const source=await readFile(new URL('../src/lib/printful/pod-authenticated-capability-issuer.ts',import.meta.url),'utf8')
 assert.ok(source.includes("import 'server-only'"))
 assert.ok(source.includes('authenticatePodLookupCustomer(accessToken,input,auth)'))
 assert.ok(source.includes('authenticatedCustomerId:verified.customerId'))
 assert.ok(source.indexOf('await authenticatePodLookupCustomer(')<
  source.indexOf('return issueSignedPodAddressCapability('))
 assert.equal(source.includes('createClient('),false)
 assert.equal(source.includes('process.env'),false)
 assert.equal(source.includes('INSERT INTO'),false)
})
