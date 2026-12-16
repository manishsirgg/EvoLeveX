'use client'
import {useEffect,useState,useTransition} from 'react'
import {useRouter} from 'next/navigation'
import Link from 'next/link'
export const panel='min-w-0 rounded-xl border border-white/10 bg-[#16191e] p-5'
export function ist(value:string|null|undefined){return value?new Date(value).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST':'—'}
export function Refresh({automatic=false}:{automatic?:boolean}){
 const router=useRouter(),[enabled,setEnabled]=useState(automatic),[pending,start]=useTransition()
 useEffect(()=>{if(!enabled)return;const id=setInterval(()=>{if(document.visibilityState==='visible'&&!document.querySelector('form :focus'))start(()=>router.refresh())},60000);return()=>clearInterval(id)},[enabled,router])
 return <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400"><label className="flex items-center gap-2"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Auto-refresh (60s)</label><button type="button" disabled={pending} onClick={()=>start(()=>router.refresh())} className="rounded-lg border border-white/15 px-3 py-2 text-white">{pending?'Refreshing…':'Refresh view'}</button></div>
}
export function Header({title,description,area}:{title:string,description:string,area:string}){return <header className="rounded-2xl border border-white/10 border-t-2 border-t-amber-400 bg-gradient-to-br from-[#1b2029] to-[#101317] p-6 md:p-8"><Link href="/admin/newsletter" className="text-sm text-amber-300">← Newsletter dashboard</Link><p className="mt-5 text-xs uppercase tracking-widest text-amber-300">The Evolution Brief / {area}</p><h1 className="mt-2 text-3xl font-bold md:text-4xl">{title}</h1><p className="mt-2 text-sm text-zinc-400">{description}</p><nav className="mt-4 flex flex-wrap gap-3 text-sm">{[['campaigns','Campaigns'],['operations','Operations'],['analytics','Analytics'],['subscribers','Subscribers']].map(([url,label])=><Link key={url} href={'/admin/newsletter/'+url} className="rounded-lg border border-white/15 px-3 py-2 hover:border-amber-400">{label}</Link>)}</nav></header>}
export function DeliveryProgress({status,approved,phase,snapshot,provider}:{status:string,approved:boolean,phase:string|null,snapshot:number|null,provider:number|string|null}){
 const stopped=status==='cancelled'||status==='needs_review'
 const submitted=status==='submitted'
 const stages=[['Plan saved',true],['Approved',approved||status==='dispatching'||submitted],['Audience snapshot',snapshot!==null&&snapshot!==undefined],['Provider campaign created',Boolean(provider)],['Submitted to Brevo',submitted]] as const
 return <div className="grid gap-2 rounded-lg border border-white/10 bg-black/20 p-3"><div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{stages.map(([label,done])=><div key={label} className={'border-t-2 pt-2 text-xs '+(done?'border-emerald-400 text-emerald-300':'border-zinc-700 text-zinc-400')}>{done?'✓ ':''}{label}</div>)}</div><p className="text-xs text-zinc-400">{stopped?'Processing stopped; inspect status before retrying.':submitted?'Provider submission recorded. See analytics for delivery.':phase==='snapshot'?'Capturing eligible audience.':phase==='prepare'?'Preparing provider recipients.':phase==='finalize'?'Final eligibility checks and provider submission.':'Waiting for dispatch.'}</p></div>
}
