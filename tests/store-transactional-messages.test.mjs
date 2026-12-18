import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {isStoreMessageEvent,storeMessageContent} from '../src/lib/store-transactional-content.ts'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
const id='89f0abb7-9d40-447b-850e-edea8eb4a2cf'
test('confirmation has order reference, purchase currency and secure account link',()=>{
 const message=storeMessageContent('confirmed',id,'10.16','INR')
 assert.match(message.subject,/EVX-89F0ABB79D/)
 assert.match(message.textContent,/INR 10.16/)
 assert.ok(message.htmlContent.includes('https://www.evolevex.com/account/orders/'+id))
 assert.throws(()=>storeMessageContent('confirmed','evil','10','INR'))
})
test('only actual shipment milestones and escaped content',()=>{
 assert.equal(isStoreMessageEvent('packed'),false)
 assert.equal(isStoreMessageEvent('delivered'),true)
 assert.match(storeMessageContent('shipped',id,'1','USD').subject,/shipped/)
 assert.ok(!storeMessageContent('confirmed',id,'<script>','USD').htmlContent.includes('<script>'))
})
test('future persisted events enqueue once, no public access',()=>{
 const sql=read('supabase/manual/490_store_transactional_messages.sql')
 for(const token of ['UNIQUE(order_id,event)','ON CONFLICT(order_id,event) DO NOTHING',"NEW.status='confirmed' AND NEW.payment_status='paid'",'ENABLE ROW LEVEL SECURITY','FROM PUBLIC,anon,authenticated,service_role','public.notifications'])assert.ok(sql.includes(token),token)
})
test('scheduler authenticates before dispatch and worker never resends uncertain messages',()=>{
 const route=read('src/app/api/cron/newsletter/route.ts')
 assert.ok(route.indexOf("status:401")<route.indexOf('await dispatchStoreTransactionalMessages()'))
 const worker=read('src/lib/store-transactional-dispatch.ts')
 assert.ok(worker.includes(".eq('state','pending')"))
 assert.ok(worker.includes('interrupted_submission'))
 assert.ok(worker.includes('email_confirmed_at'))
 assert.ok(worker.includes('provider_receipt_missing'))
})
