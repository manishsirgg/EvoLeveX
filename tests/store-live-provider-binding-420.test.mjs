import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('live binding is gated, operator-only and cannot open checkout',()=>{
 const route=read('src/app/api/store/checkout/live-provider-binding/route.ts')
 for(const token of ["STORE_LIVE_PROVIDER_BINDING_ENABLED","startsWith('rzp_live_')","can_operate_evo_store_reconciliation","p_user_id:user.id","payment_ready:false"])assert.ok(route.includes(token))
 assert.ok(route.indexOf("rpc('claim_server_store_live_dispatch'")<route.indexOf('await createStoreRazorpayProviderOrder('))
 assert.ok(route.indexOf('await createStoreRazorpayProviderOrder(')<route.indexOf('await fetchVerifiedStoreProviderOrder('))
 assert.ok(route.indexOf('await fetchVerifiedStoreProviderOrder(')<route.indexOf("rpc('bind_server_store_live_provider_order'"))
 assert.doesNotMatch(route,/keyId:|razorpay\.open/)
})
test('live binding records pending payment and prevents release during uncertain provider dispatch',()=>{
 const sql=read('supabase/manual/420_store_live_provider_binding.sql')
 for(const token of ['private.preflight_server_store_payment','evo_store_live_dispatch_claims','STORE_LIVE_DISPATCH_ALREADY_ATTEMPTED','STORE_LIVE_DISPATCH_RECONCILIATION_REQUIRED','evo_store_test_dispatch_evidence','INSERT INTO public.payments','INSERT INTO private.evo_store_live_payment_bindings','TO service_role','FROM PUBLIC,anon,authenticated,service_role']) assert.ok(sql.includes(token),token)
 assert.ok(sql.indexOf("SET state='dispatch_uncertain'")<sql.indexOf('INSERT INTO private.evo_store_live_dispatch_claims'))
})
