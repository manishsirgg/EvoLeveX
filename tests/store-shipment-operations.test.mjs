import test from 'node:test'
import assert from 'node:assert/strict'
import {shipmentQueueFor,parseShipmentQueue} from '../src/lib/store-shipment-queue.ts'
import {shipmentTimeline} from '../src/lib/store-shipment-timeline.ts'
const paid={status:'confirmed',payment_status:'paid'}
test('paid orders are grouped by actual shipment state',()=>{
 for(const [status,queue] of [[null,'awaiting'],['processing','preparing'],['packed','preparing'],['shipped','shipped'],['delivered','delivered'],['other','unknown']])assert.equal(shipmentQueueFor(paid,status,true),queue)
 assert.equal(shipmentQueueFor(paid,null,false),'unknown')
})
test('refund and late capture take precedence over shipment state',()=>{
 assert.equal(shipmentQueueFor({status:'cancelled',payment_status:'paid'},'shipped',true),'attention')
 assert.equal(shipmentQueueFor({...paid,payment_status:'partially_refunded'},'packed',true),'attention')
 assert.equal(shipmentQueueFor({...paid,payment_status:'refunded'},'delivered',true),'attention')
 assert.equal(shipmentQueueFor({status:'pending',payment_status:'pending'},null,true),'unpaid')
 assert.equal(shipmentQueueFor({status:'pending',payment_status:'pending'},'packed',true),'attention')
})
test('unknown filters default to all',()=>{
 assert.equal(parseShipmentQueue('awaiting'),'awaiting')
 assert.equal(parseShipmentQueue(['awaiting']),'all')
 assert.equal(parseShipmentQueue('invalid'),'all')
})
test('shipment timeline uses persisted timestamps and does not claim future milestones',()=>{
 const history={status:'packed',processing_at:'2026-12-18T05:00:00Z',packed_at:'2026-12-18T06:00:00Z',shipped_at:null,delivered_at:null}
 const stages=shipmentTimeline(history)
 assert.deepEqual(stages.map(s=>s.completed),[true,true,false,false])
 assert.deepEqual(stages.map(s=>s.current),[false,true,false,false])
 assert.equal(stages[1].at,history.packed_at)
 assert.equal(stages[2].at,null)
})
