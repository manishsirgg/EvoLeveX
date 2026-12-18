import test from 'node:test'
import assert from 'node:assert/strict'
import {orderDraftEstimates,suggestedClassification,inclusivePreview,invoiceNumberExample,indianFinancialYear} from '../src/lib/commerce-tax-preview.ts'
const item={id:'one',source:'store',sku_snapshot:'EVX-INTERNAL-TEST-001',product_name_snapshot:'INTERNAL TEST — Evo Store T-Shirt',quantity:1,unit_price:'10.16',discount_amount:0,total_price:'10.16'}
const draft={order:{currency:'INR',shipping_country:'India',shipping_state:'Madhya Pradesh',payment_status:'paid',subtotal:'10.16',total_amount:'10.16',discount_amount:0,shipping_amount:0,tax_amount:0},items:[item],refund_amount:0}
test('Indian test order gives provisional 5% included tax and exact minor-unit reconciliation',()=>{
 const result=orderDraftEstimates(draft,'23',[])
 assert.equal(result.place.kind,'CGST/SGST')
 assert.equal(result.lines[0].proposal.code,'6109')
 assert.deepEqual(result.lines[0].estimate,{gross:1016,tax:48,net:968,parts:[{label:'CGST',amount:24},{label:'SGST',amount:24}]})
})
test('interstate ordinary delivery uses IGST; unknown destination or foreign currency cannot determine GST',()=>{
 assert.equal(orderDraftEstimates({...draft,order:{...draft.order,shipping_state:'Maharashtra'}},'23',[]).lines[0].estimate.parts[0].label,'IGST')
 for(const order of [{shipping_country:null},{shipping_state:'Unknown'},{currency:'USD'},{shipping_country:'US'},{shipping_amount:1},{discount_amount:1},{tax_amount:1},{payment_status:'refunded'},{total_amount:12}])assert.equal(orderDraftEstimates({...draft,order:{...draft.order,...order}},'23',[]).lines[0].estimate,null)
})
test('unrecognised store item and online book do not inherit rate',()=>{
 assert.equal(suggestedClassification({...item,sku_snapshot:'other'},draft.order,[]).rate,null)
 const ebook={...item,source:'evo_vault',sku_snapshot:null,product_name_snapshot:'Aligned: Navigate Your Path to Purpose, Passion, and Prosperity'}
 assert.equal(suggestedClassification(ebook,draft.order,[]).code,'998431')
 assert.equal(orderDraftEstimates({...draft,items:[ebook]},'23',[]).lines[0].estimate,null)
})
test('only exact current draft rule matches; conflicting or incomplete rules withhold estimate',()=>{
 const rule={catalog_group:'store',product_scope:item.sku_snapshot,market:'IN',classification_code:'6109',treatment:'inclusive',tax_rate:18,review_reference:'Draft source'}
 assert.equal(suggestedClassification(item,draft.order,[rule]).rate,18)
 assert.equal(suggestedClassification(item,draft.order,[rule,rule]).rate,null)
 assert.equal(suggestedClassification(item,draft.order,[{...rule,review_reference:''}]).rate,null)
})
test('rounding and financial year example do not allocate a number',()=>{
 assert.equal(inclusivePreview('100.00',18,'IGST').tax,1525)
 assert.equal(inclusivePreview('NaN',5,'IGST'),null)
 assert.equal(indianFinancialYear(new Date('2026-03-31T18:30:00Z')),2026)
 assert.equal(invoiceNumberExample('EVX',2026),'EVX/2627/00001')
 assert.ok(invoiceNumberExample('ABCDE',2026).length<=16)
 assert.equal(invoiceNumberExample('bad!',2026),null)
})
