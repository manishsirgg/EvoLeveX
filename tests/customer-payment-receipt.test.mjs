import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {receiptPayments,paymentReceiptHtml} from '../src/lib/customer-payment-receipt.ts'
const paid={provider:'razorpay',status:'paid',amount:'10.16',currency:'INR',refunded_amount:'0',paid_at:'2026-12-18T04:28:00Z',refunded_at:null}
const order={id:'89f0abb7-9d40-447b-850e-edea8eb4a2cf',status:'confirmed',payment_status:'paid',currency:'INR',created_at:'2026-12-18T04:27:00Z',subtotal:'10.16',discount_amount:0,shipping_amount:0,tax_amount:0,total_amount:'10.16',shipping_name:'<script>alert(1)</script>',shipping_address_line1:'Test & address',items:[{source:'store',product_name_snapshot:'T-shirt <x>',sku_snapshot:'T1',quantity:1,unit_price:'10.16',total_price:'10.16'}],payments:[paid]}
test('receipt requires persisted captured payment and matching currency',()=>{
 assert.equal(receiptPayments(order).length,1)
 assert.equal(receiptPayments({...order,payment_status:'pending'}).length,0)
 assert.equal(receiptPayments({...order,payments:[{...paid,paid_at:null}]}).length,0)
 assert.equal(receiptPayments({...order,payments:[{...paid,currency:'USD'}]}).length,0)
})
test('receipt uses order snapshots and labels additional tax correctly',()=>{
 const html=paymentReceiptHtml(order,false)
 for(const s of ['EVX-89F0ABB79D','INR','10.16','Additional tax charged','not a GST tax invoice','T-shirt &lt;x&gt;','Test &amp; address','&lt;script&gt;','Save as PDF'])assert.ok(html.includes(s),s)
 assert.ok(!html.includes('<script>'))
 assert.ok(!paymentReceiptHtml(order,true).includes('class="actions"'))
})
test('refund receipt records historical received amount and refund',()=>{
 const html=paymentReceiptHtml({...order,payment_status:'refunded',status:'refunded',payments:[{...paid,status:'refunded',refunded_amount:'10.16',refunded_at:'2026-12-19T12:00:00Z'}]},true)
 assert.ok(html.includes('Refund recorded'))
 assert.ok(html.includes('refunded'))
})
test('receipt endpoint is authenticated, ownership scoped and private',()=>{
 const route=readFileSync(new URL('../src/app/api/account/orders/[id]/receipt/route.ts',import.meta.url),'utf8')
 for(const s of ['auth.getUser()',".eq('user_id',user.id)",'private, no-store','Content-Disposition','frame-ancestors'])assert.ok(route.includes(s),s)
 assert.doesNotMatch(route,/createServiceRoleClient/)
})
