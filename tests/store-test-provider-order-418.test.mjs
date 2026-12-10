import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('test dispatch remains gated, admin-only and never returns checkout credentials',()=>{
 const route=read('src/app/api/store/checkout/test-provider-order/route.ts')
 for(const token of ["STORE_TEST_PROVIDER_ORDER_ENABLED","startsWith('rzp_test_')","can_operate_evo_store_reconciliation","p_user_id:user.id","payment_ready:false"])assert.ok(route.includes(token))
 assert.ok(route.indexOf("rpc('claim_server_store_test_dispatch'")<route.indexOf('await createStoreRazorpayProviderOrder('))
 assert.ok(route.indexOf('await createStoreRazorpayProviderOrder(')<route.indexOf('await fetchVerifiedStoreProviderOrder('))
 assert.ok(route.indexOf('await fetchVerifiedStoreProviderOrder(')<route.indexOf("rpc('record_server_store_test_dispatch'"))
 assert.doesNotMatch(route,/keyId:|razorpay\.open/)
})
test('service-only claim rechecks owner, financial clearance and active hold before single dispatch',()=>{
 const sql=read('supabase/manual/418_store_test_payment_initiation.sql')
 for(const token of ['h.user_id=buyer','o.user_id=buyer','STORE_PAYMENT_CLEARANCE_REVOKED','STORE_PAYMENT_HOLD_CONFLICT','STORE_PAYMENT_SNAPSHOT_CONFLICT','STORE_TEST_DISPATCH_ALREADY_ATTEMPTED',"SET state='dispatch_uncertain'",'TO service_role','FROM PUBLIC,anon,authenticated,service_role','evo_store_test_dispatch_evidence'])assert.ok(sql.includes(token),token)
})
