import { validateCanonicalRazorpayPayment } from './razorpay-webhook.ts'
import type { RazorpayPayment } from './razorpay'

/** Canonical provider GET evidence only. Never use browser callback data as evidence. */
export function validateStoreCapture(canonical: RazorpayPayment, expected: {
 paymentId:string; orderId:string; amount:string; currency:string
}) {
 validateCanonicalRazorpayPayment(canonical,expected)
 if(canonical.amount_refunded!==0 || canonical.refund_status!==null) throw new Error('store_capture_refunded')
 return {providerOrderId:canonical.order_id,providerPaymentId:canonical.id,amountSubunits:canonical.amount,currency:canonical.currency}
}
