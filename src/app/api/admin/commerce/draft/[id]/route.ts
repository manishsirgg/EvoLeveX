import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {getCommerceTaxSettings} from '@/lib/admin-commerce-tax-settings'
import {orderDraftEstimates} from '@/lib/commerce-tax-preview'
import {draftPdf} from '@/lib/commerce-draft-pdf'
import {isUuid,orderReference} from '@/lib/customer-orders'
import type {InvoiceDraft} from '@/lib/commerce-invoice-draft'
export const dynamic='force-dynamic'
export const runtime='nodejs'
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const actor=await requireAdmin(),{id}=await params
 if(!isUuid(id))return new Response('Unavailable',{status:404,headers})
 const db=createServiceRoleClient()
 const [r,t,e]=await Promise.all([db.rpc('get_server_invoice_draft',{p_actor:actor.id,p_order_id:id}),getCommerceTaxSettings(),db.from('evo_commerce_billing_evidence').select('country,region,recipient_name,address_line,city,postal_code,gstin').eq('order_id',id).maybeSingle()])
 if(r.error||!r.data||r.data.order?.id!==id||!Array.isArray(r.data.items)||t.error||!t.supplier||e.error)return new Response('Draft unavailable',{status:404,headers})
 const draft=r.data as InvoiceDraft,order=draft.order,s=t.supplier,p=orderDraftEstimates(draft,s.state_code,t.classifications)
 const lines=['No statutory number assigned. Current supplier settings; not historical verification.','Non-ASCII text expressed as Unicode code points; see online preview for original.','',s.legal_name,'GSTIN: '+s.gstin,s.registered_address,'Order: '+orderReference(id)+' | '+order.created_at.slice(0,10),'Payment status: '+order.payment_status,'Currency: '+order.currency,'Billing evidence: '+(e.data?[e.data.recipient_name,e.data.address_line,e.data.city,e.data.region,e.data.postal_code,e.data.country,e.data.gstin].filter(Boolean).join(', '):'Not recorded for digital order; delivery: '+[order.shipping_name,order.shipping_address_line1,order.shipping_city,order.shipping_state,order.shipping_postal_code,order.shipping_country].filter(Boolean).join(', ')),'Proposed place of supply: '+(p.place?p.place.name+' / '+p.place.kind:'Pending'),'',...p.lines.flatMap(({item,proposal,estimate})=>[item.product_name_snapshot+' x '+item.quantity+' = '+order.currency+' '+item.total_price,'Proposed HSN/SAC: '+(proposal.code??'Pending')+'; rate: '+(proposal.rate===null?'Pending':proposal.rate+'% scenario'),...(estimate?['Estimated taxable value INR '+(estimate.net/100).toFixed(2),...estimate.parts.map(part=>part.label+' INR '+(part.amount/100).toFixed(2))]:['Tax calculation withheld']),'']),'Recorded total: '+order.currency+' '+order.total_amount,'Recorded refunds: '+order.currency+' '+draft.refund_amount,...(Number(draft.refund_amount)>0?['Credit-note review pending; original statutory invoice and tax treatment required.']:[]),'No tax liability, refund adjustment or statutory issuance established.']
 return new Response(new Uint8Array(draftPdf(lines)),{headers:{...headers,'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="'+orderReference(id)+'-draft.pdf"'}})
}
