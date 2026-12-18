import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {subtractPurchasedStoreItems} from '../src/lib/store-cart.ts'
import {clearStoreCheckoutAttemptKey,getStoreCheckoutAttemptKey} from '../src/lib/store-checkout-attempt-key.ts'
import {customerOrderOutcome} from '../src/lib/customer-order-outcome.ts'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
const A='123e4567-e89b-42d3-a456-426614174000',B='123e4567-e89b-42d3-a456-426614174001'
test('paid cart cleanup removes purchased quantities only',()=>{
 const cart=[{variant_id:A,quantity:3},{variant_id:B,quantity:1}]
 assert.deepEqual(subtractPurchasedStoreItems(cart,[{variant_id:A,quantity:2}]),[{variant_id:A,quantity:1},{variant_id:B,quantity:1}])
 assert.deepEqual(subtractPurchasedStoreItems(cart,[{variant_id:A,quantity:3}]),[{variant_id:B,quantity:1}])
 assert.deepEqual(subtractPurchasedStoreItems(cart,[{variant_id:'bad',quantity:1}]),cart)
})
test('retire only the matching checkout retry key',()=>{
 const values=new Map(),original=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage')
 Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)}})
 try {
  const old=getStoreCheckoutAttemptKey('reservation','A')
  clearStoreCheckoutAttemptKey('reservation','B')
  assert.equal(getStoreCheckoutAttemptKey('reservation','A'),old)
  clearStoreCheckoutAttemptKey('reservation','A')
  assert.notEqual(getStoreCheckoutAttemptKey('reservation','A'),old)
 }finally{if(original)Object.defineProperty(globalThis,'sessionStorage',original);else delete globalThis.sessionStorage}
})
test('persisted outcomes distinguish confirmed, late capture, failed, expired and refunded',()=>{
 const get=(status,payment_status,expired=false)=>customerOrderOutcome({status,payment_status,expired,physical:true})
 assert.equal(get('confirmed','paid').tone,'success')
 assert.equal(get('cancelled','paid').tone,'warning')
 assert.equal(get('pending','pending').tone,'warning')
 assert.equal(get('cancelled','failed',true).tone,'danger')
 assert.equal(get('pending','failed').tone,'danger')
 assert.equal(get('confirmed','partially_refunded').tone,'warning')
 assert.equal(get('refunded','refunded').tone,'neutral')
})
test('checkout replaces pre-payment sections only after outcome and clears cart only after verified paid',()=>{
 const view=read('src/components/store/store-checkout-review.tsx'),pay=read('src/components/store/store-pay-button.tsx'),result=read('src/components/store/store-payment-outcome.tsx')
 assert.ok(pay.indexOf("v.paymentStatus!=='paid'")<pay.indexOf("onOutcome('paid')"))
 assert.match(view,/if\(outcome==='paid'\)\{\s*clearPurchasedItems/)
 assert.match(view,/if\(paymentOutcome&&finalOrder\)return <StorePaymentResult/)
 assert.doesNotMatch(view,/This order is pending and has not been paid/)
 assert.match(result,/Order confirmed!/)
 assert.match(result,/Payment attempt failed/)
 assert.match(result,/Do not pay again/)
 assert.match(result,/Check order status/)
})
