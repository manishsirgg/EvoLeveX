import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {eligibleStoreRequests,validStaffTransition,parseRequestText} from '../src/lib/store-support-requests.ts'
const paid={status:'confirmed',payment_status:'paid',items:[{source:'store'}]}
test('paid merchandise can request cancellation before dispatch and returns after dispatch',()=>{
 assert.deepEqual(eligibleStoreRequests(paid,null,true),['cancel','refund'])
 assert.deepEqual(eligibleStoreRequests(paid,'packed',true),['cancel','refund'])
 assert.deepEqual(eligibleStoreRequests(paid,'delivered',true),['refund','return','replacement'])
 assert.deepEqual(eligibleStoreRequests(paid,null,false),['refund'])
 assert.deepEqual(eligibleStoreRequests({...paid,status:'cancelled'},null,true),['refund'])
})
test('unpaid, refunded and mixed orders are not eligible',()=>{
 for(const order of [{...paid,payment_status:'pending'},{...paid,payment_status:'refunded'},{...paid,items:[{source:'evo_vault'}]},{...paid,items:[]}])assert.deepEqual(eligibleStoreRequests(order,null,true),[])
})
test('staff state transition and reason validation',()=>{
 assert.equal(validStaffTransition('requested','in_review'),true)
 assert.equal(validStaffTransition('in_review','resolved'),true)
 assert.equal(validStaffTransition('requested','resolved'),false)
 assert.equal(validStaffTransition('resolved','in_review'),false)
 assert.equal(parseRequestText('short',10,1000),null)
 assert.equal(parseRequestText('Please review my order',10,1000),'Please review my order')
})
test('database enforces one open request, ownership, audit and no money mutation',()=>{
 const sql=readFileSync(new URL('../supabase/manual/492_store_support_requests.sql',import.meta.url),'utf8')
 for(const token of ['CREATE UNIQUE INDEX evo_store_one_open_request','ENABLE ROW LEVEL SECURITY','user_id=(SELECT auth.uid())','STORE_REQUEST_ADMIN_REQUIRED','STORE_REQUEST_RESPONSE_REQUIRED','private.evo_store_support_request_events'])assert.ok(sql.includes(token),token)
 assert.doesNotMatch(sql,/UPDATE public\.(orders|payments|evo_store_inventory)/)
})
test('server write paths authenticate, scope ownership, and CAS review state',()=>{
 const customer=readFileSync(new URL('../src/app/account/orders/[id]/support-actions.ts',import.meta.url),'utf8')
 const admin=readFileSync(new URL('../src/app/admin/store/support/actions.ts',import.meta.url),'utf8')
 assert.ok(customer.includes('auth.getUser()'))
 assert.ok(customer.includes(".eq('user_id',user.id)"))
 assert.ok(admin.indexOf('await requireAdmin()')<admin.indexOf('createServiceRoleClient().from'))
 assert.ok(admin.includes(".eq('state',from)"))
 assert.doesNotMatch(customer+admin,/razorpay|restock|payment_status:/i)
})
