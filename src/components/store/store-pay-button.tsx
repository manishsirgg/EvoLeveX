'use client'
import Link from 'next/link'
import {useRef,useState} from 'react'
import {openRazorpayCheckout} from '@/components/payments/razorpay-checkout'
import {parseProviderOrderResponse,isTrustedCheckoutCallback} from '@/lib/vault-checkout'
import {toRazorpaySubunits} from '@/lib/razorpay-money'
export function StorePayButton({order}:{order:{order_id:string;currency:string;amount:string}}){
 const running=useRef(false)
 const [status,setStatus]=useState<'idle'|'busy'|'pending'|'paid'>('idle')
 async function pay(){
  if(running.current||status!=='idle')return
  running.current=true;setStatus('busy')
  try{
   const r=await fetch('/api/store/checkout/payment',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({order_id:order.order_id})})
   const p=r.ok?parseProviderOrderResponse(await r.json()):null
   if(!p||p.orderId!==order.order_id||p.currency!==order.currency||p.amount!==toRazorpaySubunits(order.amount,order.currency)||!p.keyId.startsWith('rzp_live_'))throw Error('Payment unavailable')
   const checkout=await openRazorpayCheckout(p,'Evo Store physical order')
   if(checkout.outcome!=='success'||!isTrustedCheckoutCallback(checkout.response)||checkout.response.razorpay_order_id!==p.providerOrderId)throw Error('Payment incomplete')
   const result=await fetch('/api/store/checkout/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({paymentId:p.paymentId,razorpayOrderId:checkout.response.razorpay_order_id,razorpayPaymentId:checkout.response.razorpay_payment_id,razorpaySignature:checkout.response.razorpay_signature})})
   const v=result.ok?await result.json():null
   if(v?.orderId!==order.order_id||v.paymentStatus!=='paid'||v.orderStatus!=='confirmed')throw Error('Payment incomplete')
   setStatus('paid')
  }catch{setStatus('pending')}finally{running.current=false}
 }
 return <div className="space-y-3">
 {status==='idle'||status==='busy'?<button type="button" className="button-primary px-4 py-3" disabled={status==='busy'} onClick={()=>void pay()}>{status==='busy'?'Processing secure payment…':'Pay '+order.currency+' '+order.amount}</button>:null}
 {status==='pending'&&<p role="alert">Payment not confirmed. Do not pay again until your order status has been checked. Contact support if charged.</p>}
 {status==='paid'&&<p role="status">Payment confirmed. Your physical order is awaiting fulfilment.</p>}
 {status!=='idle'&&status!=='busy'&&<Link className="text-amber-300 underline" href={'/account/orders/'+order.order_id}>View order</Link>}
 </div>
}
