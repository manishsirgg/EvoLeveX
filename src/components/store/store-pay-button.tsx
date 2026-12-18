'use client'
import {useRef,useState} from 'react'
import {openRazorpayCheckout} from '@/components/payments/razorpay-checkout'
import {parseProviderOrderResponse,isTrustedCheckoutCallback} from '@/lib/vault-checkout'
import {toRazorpaySubunits} from '@/lib/razorpay-money'
export type StorePaymentOutcome='paid'|'failed'|'dismissed'|'unverified'
export function StorePayButton({order,onOutcome}:{order:{order_id:string;currency:string;amount:string};onOutcome:(outcome:StorePaymentOutcome)=>void}){
 const running=useRef(false)
 const [status,setStatus]=useState<'idle'|'busy'|'finished'>('idle')
 async function pay(){
  if(running.current||status!=='idle')return
  running.current=true;setStatus('busy')
  try{
   const r=await fetch('/api/store/checkout/payment',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({order_id:order.order_id})})
   const p=r.ok?parseProviderOrderResponse(await r.json()):null
   if(!p||p.orderId!==order.order_id||p.currency!==order.currency||p.amount!==toRazorpaySubunits(order.amount,order.currency)||!p.keyId.startsWith('rzp_live_'))throw Error('Payment unavailable')
   const checkout=await openRazorpayCheckout(p,'Evo Store physical order')
   if(checkout.outcome!=='success'){setStatus('finished');onOutcome(checkout.outcome);return}
   if(!isTrustedCheckoutCallback(checkout.response)||checkout.response.razorpay_order_id!==p.providerOrderId)throw Error('Payment incomplete')
   const result=await fetch('/api/store/checkout/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({paymentId:p.paymentId,razorpayOrderId:checkout.response.razorpay_order_id,razorpayPaymentId:checkout.response.razorpay_payment_id,razorpaySignature:checkout.response.razorpay_signature})})
   const v=result.ok?await result.json():null
   if(v?.orderId!==order.order_id||v.paymentStatus!=='paid'||v.orderStatus!=='confirmed')throw Error('Payment incomplete')
   setStatus('finished');onOutcome('paid')
  }catch{setStatus('finished');onOutcome('unverified')}finally{running.current=false}
 }
 return <div className="space-y-3">
 {status==='idle'||status==='busy'?<button type="button" className="button-primary px-4 py-3" disabled={status==='busy'} onClick={()=>void pay()}>{status==='busy'?'Processing secure payment…':'Pay '+order.currency+' '+order.amount}</button>:null}
 </div>
}
