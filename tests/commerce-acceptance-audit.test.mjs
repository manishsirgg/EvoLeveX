import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {invoiceDraftBlockers} from '../src/lib/commerce-invoice-draft.ts'
const supplier={legal_name:'Merchant',trade_name:'Merchant',gstin:'test',registered_address:'test',registration_type:'regular',review_reference:'review'}
const draft={order:{shipping_country:'IN',payment_status:'paid'},refund_amount:0}
test('preview always requires tax and issuance review',()=>{
 const blockers=invoiceDraftBlockers(supplier,draft)
 assert.ok(blockers.some(b=>b.includes('HSN/SAC')))
 assert.ok(blockers.some(b=>b.includes('numbering')))
})
test('digital missing location and refunded orders are flagged',()=>{
 const blockers=invoiceDraftBlockers(null,{order:{shipping_country:null,payment_status:'refunded'},refund_amount:1})
 assert.ok(blockers.some(b=>b.includes('Buyer location')))
 assert.ok(blockers.some(b=>b.includes('refund')))
 assert.ok(blockers.some(b=>b.includes('supplier')))
})
test('RPC is read-only and service-only with explicit admin check',()=>{
 const sql=readFileSync(new URL('../supabase/manual/495_commerce_acceptance_audit.sql',import.meta.url),'utf8')
 assert.equal((sql.match(/r.code IN \('admin','super_admin'\)/g)||[]).length,2)
 assert.match(sql,/FROM PUBLIC,anon,authenticated,service_role/)
 assert.match(sql,/TO service_role/)
 assert.doesNotMatch(sql,/\b(?:INSERT INTO|UPDATE public|DELETE FROM)\b/i)
 assert.match(sql,/p.paid_at IS NOT NULL/)
})
test('draft route has no issuance action and clearly labels preview',()=>{
 const page=readFileSync(new URL('../src/app/admin/commerce/audit/[id]/page.tsx',import.meta.url),'utf8')
 assert.match(page,/requireAdmin\(\)/)
 assert.match(page,/DRAFT — NOT A TAX INVOICE/)
 assert.match(page,/No invoice number has been assigned/)
 assert.doesNotMatch(page,/action=|\.insert\(|\.update\(/)
})
