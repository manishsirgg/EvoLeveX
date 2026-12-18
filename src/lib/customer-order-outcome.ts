/** Customer messaging must be based on persisted order and payment state, not a redirect query parameter. */
export function customerOrderOutcome({status,payment_status,expired,physical}:{status:string;payment_status:string;expired:boolean;physical:boolean}):{tone:'success'|'warning'|'danger'|'neutral';title:string;message:string}{
 if(payment_status==='refunded'||status==='refunded')return {tone:'neutral',title:'Order refunded',message:'See the payment summary for the recorded refund.'}
 if(payment_status==='partially_refunded')return {tone:'warning',title:'Payment partially refunded',message:'See the payment summary for the recorded refund and remaining charge.'}
 if(status==='cancelled'&&payment_status==='paid')return {tone:'warning',title:'Payment received after cancellation',message:'This order will not be fulfilled. Contact support for reconciliation. Do not pay again.'}
 if(status==='confirmed'&&payment_status==='paid')return {tone:'success',title:'Payment successful — order confirmed',message:physical?'Your order is confirmed. Check the shipment section for fulfilment updates.':'Your payment is confirmed. Check the items below for access to your purchases.'}
 if(expired)return {tone:'danger',title:'Checkout expired',message:'This order is no longer payable. If you were charged, contact support before paying again.'}
 if(status==='cancelled')return {tone:'danger',title:'Order cancelled',message:'This order will not be fulfilled. Check the payment summary before starting another purchase.'}
 if(payment_status==='failed')return {tone:'danger',title:'Payment failed',message:'Payment is not confirmed. If you were charged, contact support before paying again.'}
 return {tone:'warning',title:'Awaiting payment confirmation',message:'Check this order again shortly. Do not pay again if a payment was attempted or you were charged.'}
}
