'use client'
import {useState,useRef} from 'react'
import {useRouter} from 'next/navigation'
import {advanceStoreShipment} from './shipment-action'
export function StoreShipmentControl({orderId,status}:{orderId:string;status:string|null}){
 const router=useRouter(),running=useRef(false)
 const [courier,setCourier]=useState(''),[tracking,setTracking]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const next=status===null?'processing':status==='processing'?'packed':status==='packed'?'shipped':status==='shipped'?'delivered':null
 if(!next)return null
 return <form className="space-y-3" onSubmit={async e=>{
 e.preventDefault();if(running.current||!window.confirm('Record shipment status: '+next+'?'))return
 running.current=true;setBusy(true);setMessage('')
 try{const result=await advanceStoreShipment(orderId,next,next==='shipped'?courier:null,next==='shipped'?tracking:null);setMessage(result.message);if(result.ok)router.refresh()}
 catch{setMessage('Shipment update unavailable.')}finally{running.current=false;setBusy(false)}
 }}>
 {next==='shipped'&&<><label className="block text-sm">Courier<input required maxLength={80} value={courier} onChange={e=>setCourier(e.target.value)} className="mt-1 block w-full border border-white/20 bg-zinc-900 p-3"/></label><label className="block text-sm">Tracking number<input required maxLength={100} value={tracking} onChange={e=>setTracking(e.target.value)} className="mt-1 block w-full border border-white/20 bg-zinc-900 p-3"/></label></>}
 <button type="submit" disabled={busy} className="button-primary px-4 py-3 capitalize">{busy?'Updating…':'Mark '+next}</button>
 {message&&<p role="status" className="text-sm">{message}</p>}
 </form>
}
