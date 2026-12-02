import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash,createHmac} from 'node:crypto'
import {digestPodCustomerLookup} from '../src/lib/printful/pod-signed-customer-lookup.ts'
import {canonicalPodIssuanceMessage} from '../src/lib/printful/pod-issuance-authorization.ts'
import {authorizePodIssuanceWithFreshCustomerAuth}
 from '../src/lib/printful/pod-authenticated-issuance-signer-policy.ts'

const customerId='a1000000-0000-4000-8000-000000000001'
const otherId='a1000000-0000-4000-8000-000000000002'
const addressId='a1000000-0000-4000-8000-000000000003'
const input={customerId,addressId,currency:'USD',
 items:[{variantId:'a1000000-0000-4000-8000-000000000004',quantity:2}]}
const nowMs=Date.parse('2026-12-02T08:00:00.000Z')
const accessToken='test-only-opaque-access-token'
const secret=Buffer.alloc(32,0xab)
const tuple={
 customerId,addressId,lookupDigest:digestPodCustomerLookup(input),
 tokenDigest:createHash('sha256').update('f'.repeat(64)).digest('hex'),
 nonce:'a'.repeat(32),issuedAt:Math.floor(nowMs/1000),
}
const request={lookup:input,customerAccessToken:accessToken,tuple}
const auth={getUser:async()=>({data:{user:{id:customerId}},error:null})}
const deps={auth,keyId:'test-v1',secret,nowMs:()=>nowMs}
const deny=async(req=request,dep=deps)=>
 assert.rejects(authorizePodIssuanceWithFreshCustomerAuth(req,dep),
  {message:'STORE_POD_SIGNER_DENIED'})

test('independent policy validates customer again and signs exact SQL issuance message',async()=>{
 let called=0
 const strictAuth={getUser:async token=>{
  called++
  assert.equal(token,accessToken)
  return {data:{user:{id:customerId}},error:null}
 }}
 const result=await authorizePodIssuanceWithFreshCustomerAuth(request,{...deps,auth:strictAuth})
 assert.equal(called,1)
 assert.equal(result.keyId,'test-v1')
 const payload=canonicalPodIssuanceMessage({...tuple,keyId:'test-v1'})
 assert.deepEqual(result.signature,createHmac('sha256',secret).update(payload).digest())
 assert.equal(Object.isFrozen(result),true)
})
test('rejects another authenticated customer, missing or failed Auth before signing',async()=>{
 await deny(request,{...deps,auth:{getUser:async()=>({data:{user:{id:otherId}},error:null})}})
 await deny(request,{...deps,auth:{getUser:async()=>({data:{user:null},error:null})}})
 await deny(request,{...deps,auth:{getUser:async()=>({data:null,error:'expired'})}})
 await deny(request,{...deps,auth:{getUser:async()=>{throw Error('network fail')}}})
 await deny({...request,customerAccessToken:'bad'})
})
test('altered cart, address, currency, customer and issued hash fail closed',async()=>{
 for(const lookup of [
  {...input,customerId:otherId},
  {...input,addressId:otherId},
  {...input,currency:'INR'},
  {...input,items:[{...input.items[0],quantity:3}]},
  {...input,items:[{...input.items[0],variantId:otherId}]},
 ])await deny({...request,lookup})
 for(const patch of [
  {customerId:otherId},{addressId:otherId},
  {lookupDigest:'0'.repeat(64)},
  {tokenDigest:'invalid'},
  {nonce:'invalid'},
 ])await deny({...request,tuple:{...tuple,...patch}})
})
test('stale and future issuance requests and invalid signing config rejected',async()=>{
 await deny({...request,tuple:{...tuple,issuedAt:tuple.issuedAt-21}})
 await deny({...request,tuple:{...tuple,issuedAt:tuple.issuedAt+6}})
 await deny(request,{...deps,secret:Buffer.alloc(16)})
 await deny(request,{...deps,keyId:'BAD'})
 await deny(request,{...deps,nowMs:()=>Number.NaN})
})
test('invalid inputs do not invoke remote customer auth',async()=>{
 let calls=0
 const counting={...deps,auth:{getUser:async()=>{calls++;return {data:{user:{id:customerId}},error:null}}}}
 await deny({...request,lookup:{...input,currency:'INR'}},counting)
 await deny({...request,tuple:{...tuple,issuedAt:tuple.issuedAt-60}},counting)
 assert.equal(calls,0)
})
