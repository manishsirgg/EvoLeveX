'use client'
import {useState} from 'react'
import {retireExpiredStoreOrder} from './expiry-action'
export function StoreExpiryControl({orderId}:{orderId:string}){
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 return <section className="space-y-3 border border-amber-300/30 p-5">
 <h2 className="font-semibold">Expired payment reservation</h2>
 <p className="text-sm text-zinc-300">Review Razorpay before releasing an expired reservation. Late captures must be refunded manually; do not fulfil a cancelled order.</p>
 <button type="button" className="button-secondary px-4 py-3" disabled={busy} onClick={async()=>{
 if(!window.confirm('Release expired stock? Any later payment must be reconciled and refunded.'))return
 setBusy(true)
 try{const r=await retireExpiredStoreOrder(orderId);setMessage(r.message)}catch{setMessage('Reconciliation unavailable.')}finally{setBusy(false)}
 }}>Release expired reservation</button>
 {message&&<p role="status">{message}</p>}
 </section>
}
