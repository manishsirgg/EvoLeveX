import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('expired bound holds release only through audited retirement and late captures never settle',()=>{
 const sql=read('supabase/manual/422_store_expiry_refund_reconciliation.sql')
 for(const token of ['EVO_STORE_CHECKOUT_RECONCILIATION_REQUIRED','STORE_RETIRE_UNBOUND_ATTEMPT','evo_store_retired_live_holds','evo_store_late_captures',"'settled',false,'late_capture',true","private.finish_evo_store_checkout_hold(h.id,'expired')","r.code IN ('admin','super_admin')"])assert.ok(sql.includes(token),token)
 assert.ok(sql.indexOf("'settled',false,'late_capture',true")<sql.indexOf('UPDATE public.evo_store_inventory'))
})
test('refunds are verified and recorded without automatic restock or provider refund initiation',()=>{
 const sql=read('supabase/manual/422_store_expiry_refund_reconciliation.sql').split('CREATE FUNCTION public.reconcile_server_store_refund_event')[1]
 assert.ok(sql.includes('ON CONFLICT(provider,provider_refund_id) DO NOTHING'))
 assert.ok(sql.includes('cumulative*scale>p_canonical_refunded'))
 assert.doesNotMatch(sql,/UPDATE public\.evo_store_inventory|digital_access/)
 const code=read('src/lib/razorpay-refund-reconciliation.ts')
 assert.ok(code.indexOf('validateCanonicalRazorpayRefund(')<code.indexOf("rpc('reconcile_server_store_refund_event'"))
})
