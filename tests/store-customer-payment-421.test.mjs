import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('customer payment is gated and uses canonical confirmation',()=>{
 const route=read('src/app/api/store/checkout/payment/route.ts')
 assert.ok(route.includes('storeCustomerPaymentEnabled()'))
 assert.ok(route.includes('p_user_id:user.id'))
 assert.ok(route.indexOf("rpc('claim_server_store_live_dispatch'")<route.indexOf('await createStoreRazorpayProviderOrder('))
 const verify=read('src/app/api/store/checkout/verify/route.ts')
 assert.ok(verify.includes('verifyRazorpayCheckoutSignature'))
 assert.ok(verify.indexOf('await fetchRazorpayPayment(')<verify.indexOf("rpc('confirm_server_store_capture'"))
 const ui=read('src/components/store/store-pay-button.tsx')
 assert.ok(ui.includes('toRazorpaySubunits(order.amount,order.currency)'))
 assert.ok(read('src/components/store/store-payment-outcome.tsx').includes('Do not pay again'))
 assert.ok(ui.indexOf("v.paymentStatus!=='paid'")<ui.indexOf("onOutcome('paid')"))
})
test('capture and refund routing isolates physical orders',()=>{
 const capture=read('src/lib/razorpay-captured-payment-reconciliation.ts')
 assert.ok(capture.includes("lines.every(line=>line.source==='store')"))
 assert.ok(capture.includes("rpc('reconcile_server_store_capture_event'"))
 const refund=read('src/lib/razorpay-refund-reconciliation.ts')
 assert.ok(refund.includes('store_refund_reconciliation_required'))
 const sql=read('supabase/manual/421_store_customer_payment_confirmation.sql')
 assert.ok(sql.includes('o.user_id=p_user_id'))
 assert.ok(sql.includes('private.settle_verified_store_capture'))
 assert.ok(sql.includes('FROM PUBLIC,anon,authenticated,service_role'))
})
