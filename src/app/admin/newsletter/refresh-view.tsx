'use client'
import {useEffect,useState,useTransition} from 'react'
import {useRouter} from 'next/navigation'
export function Refresh({automatic=false}:{automatic?:boolean}){
 const router=useRouter(),[enabled,setEnabled]=useState(automatic),[pending,start]=useTransition()
 useEffect(()=>{if(!enabled)return;const id=setInterval(()=>{if(document.visibilityState==='visible'&&!document.querySelector('form :focus'))start(()=>router.refresh())},60000);return()=>clearInterval(id)},[enabled,router])
 return <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400"><label className="flex items-center gap-2"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Auto-refresh (60s)</label><button type="button" disabled={pending} onClick={()=>start(()=>router.refresh())} className="rounded-lg border border-white/15 px-3 py-2 text-white">{pending?'Refreshing…':'Refresh view'}</button></div>
}
