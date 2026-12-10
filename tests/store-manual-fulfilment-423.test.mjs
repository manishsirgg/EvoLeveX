import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('shipment writes require administrator, paid confirmed Store order and consumed hold',()=>{
 const sql=read('supabase/manual/423_store_manual_fulfilment.sql')
 for(const token of ["r.code IN ('admin','super_admin')","h.status<>'consumed'","o.status<>'confirmed'","o.payment_status<>'paid'","i.source IS DISTINCT FROM 'store'","p.refunded_amount=0","STORE_SHIPMENT_TRANSITION_INVALID","STORE_SHIPMENT_TRACKING_CONFLICT","UNIQUE(order_id,status)","TO service_role"])assert.ok(sql.includes(token),token)
 assert.doesNotMatch(sql,/UPDATE public\.(orders|payments|evo_store_inventory)/)
})
test('tracking is owner-scoped and no write controls appear in customer page',()=>{
 const sql=read('supabase/manual/423_store_manual_fulfilment.sql')
 assert.ok(sql.includes('o.user_id=(SELECT auth.uid())'))
 assert.ok(sql.includes('ENABLE ROW LEVEL SECURITY'))
 const customer=read('src/app/account/orders/[id]/page.tsx')
 assert.ok(customer.includes('getStoreShipment(supabase,order.id)'))
 assert.doesNotMatch(customer,/StoreShipmentControl|advanceStoreShipment/)
 const action=read('src/app/admin/store/orders/[id]/shipment-action.ts')
 assert.ok(action.indexOf('await requireAdmin()')<action.indexOf('createServiceRoleClient().rpc'))
 assert.ok(action.includes('STORE_MANUAL_FULFILMENT_ENABLED'))
})
