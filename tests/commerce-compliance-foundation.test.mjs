import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parseBillingEvidence} from '../src/lib/commerce-billing-evidence.ts'
import {ledgerCsv} from '../src/lib/commerce-ledger-csv.ts'
import {draftPdf} from '../src/lib/commerce-draft-pdf.ts'
const b={country:'IN',region:'Madhya Pradesh',recipient_name:'Customer',address_line:'Line 1',city:'Indore',postal_code:'452010',gstin:''}
test('billing evidence required, independent of currency',()=>{
 assert.deepEqual(parseBillingEvidence(b),b)
 assert.equal(parseBillingEvidence({...b,country:'',currency:'INR'}),null)
 assert.equal(parseBillingEvidence({...b,region:'Unknown'}),null)
 assert.equal(parseBillingEvidence({...b,postal_code:'123'}),null)
 assert.equal(parseBillingEvidence({...b,gstin:'fake'}),null)
 assert.ok(parseBillingEvidence({...b,country:'US',region:'California',postal_code:'90001'}))
})
test('CSV avoids formula injection and preserves signed refund amounts',()=>{
 const csv=ledgerCsv([{event_type:'refund',amount:'-10.16',billing_region:'=1+1',currency:'INR'}])
 assert.match(csv,/"-10.16"/)
 assert.match(csv,/"'=1\+1"/)
})
test('PDF is valid structure, labelled draft, escapes text and paginates',()=>{
 const pdf=draftPdf(Array.from({length:90},()=>'(parentheses) \\ test ₹')).toString('ascii')
 assert.match(pdf,/^%PDF-1.4/)
 assert.match(pdf,/DRAFT - NOT A TAX INVOICE OR CREDIT NOTE/)
 assert.match(pdf,/\/Count 3/)
 assert.match(pdf,/\[U\+20B9\]/)
 const xref=Number(pdf.match(/startxref\n(\d+)/)[1])
 assert.equal(pdf.slice(xref,xref+4),'xref')
})
test('billing evidence and all draft tables deny client writes and do not issue invoices',()=>{
 const sql=readFileSync(new URL('../supabase/manual/497_commerce_compliance_foundation.sql',import.meta.url),'utf8')
 assert.match(sql,/BILLING_ALREADY_RESERVED/)
 assert.match(sql,/LEGACY_RESERVATION_REVIEW/)
 assert.match(sql,/GRANT SELECT ON public.evo_commerce_billing_evidence TO service_role/)
 assert.doesNotMatch(sql,/GRANT .* TO authenticated/)
 assert.doesNotMatch(sql,/INSERT INTO public\.payments/)
})
