'use client'
import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import {NewsletterChallenge} from './newsletter-challenge'
import type {NewsletterSource} from '@/lib/newsletter-audience'
export function NewsletterForm({source='newsletter',defaultEmail='',onSubscribed}:{source?:NewsletterSource,defaultEmail?:string,onSubscribed?:()=>void}) {
 const [message,setMessage]=useState('')
 const [busy,setBusy]=useState(false)
 const [challenge,setChallenge]=useState(''),[attempt,setAttempt]=useState(0)
 const challengeRequired=Boolean(process.env.NEXT_PUBLIC_NEWSLETTER_TURNSTILE_SITE_KEY)
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(busy||(challengeRequired&&!challenge))return
  const form=e.currentTarget
  const data=new FormData(form)
  setBusy(true)
  try {
   const res=await fetch('/api/newsletter/subscribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:data.get('email'),consent:true,website:data.get('website'),source,challenge})})
   const result=await res.json()
   setMessage(result.message)
   if(res.ok&&result.subscribed===true){form.reset();try{window.localStorage.setItem('evolevex_newsletter_subscribed_v1','yes')}catch{}onSubscribed?.()}
   else if(res.ok)form.reset()
  }catch{setMessage('Please try again later.')}
  finally{setBusy(false);setChallenge('');setAttempt(v=>v+1)}
 }
 return <form onSubmit={submit} className="grid gap-4 max-w-xl">
 <label className="grid gap-2 text-sm text-zinc-300">Email address<input required type="email" name="email" defaultValue={defaultEmail} maxLength={254} autoComplete="email" placeholder="you@example.com" className="w-full border border-white/20 bg-black/40 px-4 py-3 text-white"/></label>
 <div hidden><input name="website" tabIndex={-1} autoComplete="off"/></div>
 <NewsletterChallenge onToken={setChallenge} attempt={attempt}/>
 {challengeRequired&&!challenge&&<p role="status" className="text-xs text-zinc-400">Completing security verification…</p>}
 <button disabled={busy||(challengeRequired&&!challenge)} className="button-primary px-5 py-3">{busy?'Submitting…':'Subscribe for Free →'}</button>
 <p className="text-xs text-zinc-400">By clicking Subscribe for Free, you agree to receive The Evolution Brief and related EvoLeveX updates by email. Unsubscribe anytime. Read our <Link href="/privacy-policy" className="underline">Privacy Policy</Link>.</p>
 <p role="status" className="text-sm text-amber-300">{message}</p>
 </form>
}
