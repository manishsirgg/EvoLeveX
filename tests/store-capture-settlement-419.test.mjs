import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validateStoreCapture} from '../src/lib/store-capture-verification.ts'
const expected={paymentId:'pay_123456789',orderId:'order_123456789',amount:'10.00',currency:'INR'}
const captured={id:expected.paymentId,order_id:expected.orderId,amount:1000,currency:'INR',status:'captured',captured:true,amount_refunded:0,refund_status:null}
test('capture must match canonical provider identity, amount, currency and unrefunded state',()=>{
 assert.equal(validateStoreCapture(captured,expected).amountSubunits,1000)
 for(const patch of [{amount:999},{currency:'USD'},{captured:false},{status:'authorized'},{amount_refunded:1},{refund_status:'partial'},{order_id:'order_987654321'}])assert.throws(()=>validateStoreCapture({...captured,...patch},expected))
})
test('settlement contract keeps test attempts out, locks hold first and consumes once',()=>{
 const sql=readFileSync(new URL('../supabase/manual/419_store_capture_settlement.sql',import.meta.url),'utf8')
 for(const token of ['STORE_CAPTURE_LIVE_BINDING_REQUIRED','evo_store_test_dispatch_evidence','EXCEPT ALL','STORE_CAPTURE_RECONCILIATION_REQUIRED',"h.status='consumed'","quantity_on_hand=s.quantity_on_hand-i.quantity","quantity_reserved=s.quantity_reserved-i.quantity","status='consumed'","status='confirmed'","FROM PUBLIC,anon,authenticated,service_role"])assert.ok(sql.includes(token),token)
 assert.ok(sql.indexOf('WHERE id=hold_id FOR UPDATE')<sql.indexOf('WHERE id=p_order_id AND user_id=h.user_id FOR UPDATE'))
 assert.ok(sql.indexOf("'duplicate',true")<sql.indexOf('UPDATE public.evo_store_inventory'))
 assert.doesNotMatch(sql,/GRANT EXECUTE/i)
})
