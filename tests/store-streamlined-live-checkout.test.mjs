import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {getStoreCheckoutAttemptKey} from '../src/lib/store-checkout-attempt-key.ts'

test('checkout prepares each validated stage automatically without initiating a charge',async()=>{
 const view=await readFile(new URL('../src/components/store/store-checkout-review.tsx',import.meta.url),'utf8')
 for(const marker of ['await reviewQuote(id)','if(customerPaymentEnabled)await finalizeOrder(id,q)','if(customerPaymentEnabled)await checkPaymentReadiness(order)','if(customerPaymentEnabled)await claimPaymentIntent(order,true)', "customerPaymentEnabled&&finalOrder&&claimStatus==='reserved'?<StorePayButton", 'Retry delivery charges'])assert.ok(view.includes(marker),marker)
 assert.doesNotMatch(view,/fetch\('\/api\/store\/checkout\/payment['"]/)
 assert.ok(view.includes("previous.grand_total===null"))
 assert.ok(view.includes("previous.status==='expired'||previous.status==='released'"))
})

test('expired unfinalized reservation may renew its key while other retries reuse it',()=>{
 const values=new Map()
 const old=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage')
 Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}})
 try{
  const first=getStoreCheckoutAttemptKey('reservation','cart')
  assert.equal(getStoreCheckoutAttemptKey('reservation','cart'),first)
  const renewed=getStoreCheckoutAttemptKey('reservation','cart',true)
  assert.notEqual(renewed,first)
  assert.equal(getStoreCheckoutAttemptKey('reservation','cart'),renewed)
 }finally{
  if(old)Object.defineProperty(globalThis,'sessionStorage',old)
  else delete globalThis.sessionStorage
 }
})
