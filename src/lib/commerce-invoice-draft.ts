export type InvoiceSupplier = {legal_name:string;trade_name:string;gstin:string;registered_address:string;registration_type:string;review_reference:string}
export type DraftItem={id:string;source:string;product_name_snapshot:string;sku_snapshot:string|null;quantity:number;unit_price:number|string;discount_amount:number|string;total_price:number|string}
export type DraftOrder={id:string;created_at:string;currency:string;subtotal:number|string;discount_amount:number|string;shipping_amount:number|string;tax_amount:number|string;total_amount:number|string;payment_status:string;shipping_name:string|null;shipping_address_line1:string|null;shipping_address_line2:string|null;shipping_city:string|null;shipping_state:string|null;shipping_postal_code:string|null;shipping_country:string|null}
export type InvoiceDraft={order:DraftOrder;items:DraftItem[];recorded_store_tax:number|string|null;refund_amount:number|string}

export function invoiceDraftBlockers(supplier:InvoiceSupplier|null,draft:InvoiceDraft){
 const blockers:string[]=[]
 if(!supplier?.legal_name||!supplier.gstin||!supplier.registered_address||supplier.registration_type==='unconfirmed'||!supplier.review_reference)blockers.push('Confirm supplier identity and registration details.')
 if(supplier?.registration_type==='composition')blockers.push('Confirm the correct document type for composition registration.')
 if(!draft.order.shipping_country)blockers.push('Buyer location and place of supply are not recorded; payment currency does not establish tax jurisdiction.')
 blockers.push('Verify the applicable HSN/SAC, tax treatment, tax rate and place of supply for each line.')
 if(draft.order.payment_status!=='paid'||Number(draft.refund_amount)>0)blockers.push('Review refund and credit-note requirements against original transaction.')
 blockers.push('Confirm invoice numbering, date, required recipient details and any applicable compliance requirements before issuing.')
 return blockers
}
