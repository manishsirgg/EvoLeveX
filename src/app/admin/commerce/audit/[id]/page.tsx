import Link from 'next/link'
import {notFound} from 'next/navigation'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {getCommerceTaxSettings} from '@/lib/admin-commerce-tax-settings'
import {invoiceDraftBlockers,type InvoiceDraft} from '@/lib/commerce-invoice-draft'
import {orderDraftEstimates,invoiceNumberExample,indianFinancialYear} from '@/lib/commerce-tax-preview'
import {isUuid,orderReference} from '@/lib/customer-orders'

export default async function InvoiceDraftPage({params}:{params:Promise<{id:string}>}){
 const actor=await requireAdmin()
 const {id}=await params
 if(!isUuid(id))notFound()
 const tax=await getCommerceTaxSettings()
 let draft:InvoiceDraft|null=null
 try{
  const {data,error}=await createServiceRoleClient().rpc('get_server_invoice_draft',{p_actor:actor.id,p_order_id:id})
  if(!error&&data?.order?.id===id&&Array.isArray(data.items))draft=data as InvoiceDraft
 }catch{}
 if(!draft||tax.error)return <section className="space-y-4"><Link href="/admin/commerce/audit" className="text-amber-300">← Audit</Link><p role="alert">Draft unavailable. A recorded payment and tax configuration are required.</p></section>
 const {order}=draft,supplier=tax.supplier
 const evidence=await createServiceRoleClient().from('evo_commerce_billing_evidence').select('country,region,recipient_name,address_line,city,postal_code,gstin,captured_at').eq('order_id',id).maybeSingle()
 const preview=orderDraftEstimates(draft,supplier?.state_code??'',tax.classifications)
 const example=invoiceNumberExample(supplier?.invoice_prefix??'',indianFinancialYear(new Date(order.created_at)))
 const inr=(minor:number)=>'₹'+(minor/100).toFixed(2)
 const money=(amount:number|string)=>order.currency+' '+String(amount)
 return <section className="space-y-6">
  <Link href="/admin/commerce/audit" className="text-sm text-amber-300">← Commerce audit</Link>
  <h1 className="text-3xl font-semibold">Invoice draft preview</h1>
  <Link href={'/api/admin/commerce/draft/'+id} className="inline-block text-amber-300">Download draft PDF</Link>
  <p role="status" className="rounded border border-amber-400/40 bg-amber-400/10 p-4 text-amber-200">DRAFT — NOT A TAX INVOICE. No invoice number has been assigned. Current supplier settings are previewed against historical order data; no tax liability is established.</p>
  <section className="grid gap-4 md:grid-cols-2"><div className="rounded border border-white/10 p-5"><h2 className="text-xl font-semibold">Supplier</h2><p>{supplier?.legal_name||'Unconfirmed'}</p><p>{supplier?.trade_name}</p><p>GSTIN: {supplier?.gstin||'Unconfirmed'}</p><p>{supplier?.registered_address}</p><p>Registration: {supplier?.registration_type}</p></div><div className="rounded border border-white/10 p-5"><h2 className="text-xl font-semibold">Order and recipient</h2><p>{orderReference(order.id)} · {order.created_at.slice(0,10)}</p><p>Payment: {order.payment_status.replaceAll('_',' ')}</p><p>{order.shipping_name||evidence.data?.recipient_name||'Recipient details not recorded for invoice'}</p>{evidence.data&&<div className="text-sm"><p>Buyer-declared billing: {evidence.data.address_line}, {evidence.data.city}, {evidence.data.region} {evidence.data.postal_code}, {evidence.data.country}</p><p>GSTIN: {evidence.data.gstin||'Not provided'} · Recorded before payment; verification pending.</p></div>}{evidence.error&&<p role="alert">Billing evidence unavailable.</p>}<p>{[order.shipping_address_line1,order.shipping_address_line2,order.shipping_city,order.shipping_state,order.shipping_postal_code,order.shipping_country].filter(Boolean).join(', ')}</p><p className="text-sm text-zinc-400">{preview.place?`Proposed place of supply: ${preview.place.name} (${preview.place.state}) · ${preview.place.kind}. Confirm ordinary direct delivery and buyer details.`:'Place of supply and recipient GSTIN require review.'}</p></div></section>
  <section className="space-y-3 rounded border border-white/10 p-5"><h2 className="text-xl font-semibold">Recorded order lines</h2>{preview.lines.map(({item,proposal,estimate})=><article key={item.id} className="border-b border-white/10 pb-3"><h3 className="font-semibold">{item.product_name_snapshot}</h3><p className="text-sm text-zinc-400">{item.quantity} × {money(item.unit_price)} · {item.sku_snapshot||item.source}</p><p>{money(item.total_price)}</p><p className="text-sm text-amber-200">Proposed HSN/SAC: {proposal.code??'Unclassified'} · {proposal.rate===null?'Rate pending':`${proposal.rate}% inclusive scenario`}</p><p className="text-xs text-zinc-400">{proposal.reason}</p>{estimate?<dl className="mt-2 space-y-1 text-sm"><div>Estimated taxable value: {inr(estimate.net)}</div>{estimate.parts.map(part=><div key={part.label}>{part.label}: {inr(part.amount)}</div>)}<div>Estimated included tax: {inr(estimate.tax)}</div></dl>:<p className="text-sm text-zinc-400">Tax calculation withheld: missing jurisdiction, classification, or supported original charge breakdown.</p>}</article>)}
   <dl className="space-y-2 text-sm"><div>Subtotal: {money(order.subtotal)}</div><div>Discount: {money(order.discount_amount)}</div><div>Shipping: {money(order.shipping_amount)}</div><div>Additional tax recorded: {money(order.tax_amount)}</div>{draft.recorded_store_tax!==null&&<div>Product tax included in recorded Store snapshot: {money(draft.recorded_store_tax)}</div>}<div className="font-semibold">Recorded total: {money(order.total_amount)}</div><div>Recorded refunds: {money(draft.refund_amount)}</div>{Number(draft.refund_amount)>0&&<div className="text-amber-200">Credit-note review required. No original statutory invoice or tax adjustment is established; do not issue a credit note from payment-refund data alone.</div>}</dl>
  </section>
  <section className="rounded border border-amber-400/30 p-5"><h2 className="text-xl font-semibold">Before issuance</h2>{example&&<p className="mt-2 text-sm text-zinc-400">Illustrative order-year number format: {example} (example only; sequence not allocated).</p>}<ul className="mt-3 list-disc space-y-2 pl-5 text-sm">{invoiceDraftBlockers(supplier,draft).map(b=><li key={b}>{b}</li>)}</ul><Link href="/admin/commerce/tax" className="mt-4 inline-block text-sm text-amber-300">Review tax settings</Link></section>
 </section>
}
