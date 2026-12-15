'use client'
import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import {NewsletterChallenge} from './newsletter-challenge'
import type {NewsletterSource} from '@/lib/newsletter-audience'
export function NewsletterForm({source='newsletter',defaultEmail=''}:{source?:NewsletterSource,defaultEmail?:string}) {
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
   const res=await fetch('/api/newsletter/subscribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:data.get('email'),consent:data.get('consent')==='on',website:data.get('website'),source,challenge})})
   const result=await res.json()
   setMessage(result.message)
   if(res.ok)form.reset()
  }catch{setMessage('Please try again later.')}
  finally{setBusy(false);setChallenge('');setAttempt(v=>v+1)}
 }
 return <form onSubmit={submit} className="grid gap-4 max-w-xl">
 <label className="grid gap-2 text-sm text-zinc-300">Email address<input required type="email" name="email" defaultValue={defaultEmail} maxLength={254} autoComplete="email" placeholder="you@example.com" className="w-full border border-white/20 bg-black/40 px-4 py-3 text-white"/></label>
 <div hidden><input name="website" tabIndex={-1} autoComplete="off"/></div>
 <label className="flex items-start gap-3 text-sm text-zinc-300"><input required type="checkbox" name="consent" className="mt-1"/> <span>I agree to receive The Evolution Brief and related EvoLeveX updates by email. <Link href="/privacy-policy" className="underline">Privacy policy</Link>.</span></label>
 <NewsletterChallenge onToken={setChallenge} attempt={attempt}/>
 <button disabled={busy||(challengeRequired&&!challenge)} className="button-primary px-5 py-3">{busy?'Submitting…':'Join the Evolution →'}</button>
 <p className="text-xs text-zinc-400">Free to join. Confirm your email before receiving newsletters. Unsubscribe anytime.</p>
 <p role="status" className="text-sm text-amber-300">{message}</p>
 </form>
}
