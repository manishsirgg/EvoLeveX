import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import {requestFingerprint,verifyNewsletterChallenge} from '@/lib/newsletter-abuse'
import {audienceSource} from '@/lib/newsletter-audience'
import {confirmationEnabled,token,digest,sendConfirmation} from '@/lib/newsletter-brevo'

export async function POST(request: NextRequest) {
 const json = (message: string, status = 200, subscribed = false) => NextResponse.json({message,subscribed}, {status, headers: {'Cache-Control':'no-store'}})
 if (request.headers.get('origin') !== request.nextUrl.origin) return json('Invalid request.',403)
 if (!request.headers.get('content-type')?.startsWith('application/json')) return json('Invalid request.',415)
 try {
  if(Number(request.headers.get('content-length')??0)>4096)return json('Invalid request.',413)
  const reader=request.body?.getReader()
  if(!reader)return json('Invalid request.',400)
  const decoder=new TextDecoder();let raw='',bytes=0
  while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>4096){await reader.cancel();return json('Invalid request.',413)}raw+=decoder.decode(value,{stream:true})}
  raw+=decoder.decode()
  if (raw.length > 4096) return json('Invalid request.',400)
  const data = JSON.parse(raw)
  if (!data || typeof data !== 'object' || data.consent !== true) return json('Please provide consent.',400)
  if (data.website) return json('Thank you for your interest.')
  const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) return json('Enter a valid email address.',400)
  const source = audienceSource(data.source)??'newsletter'
  const fingerprint=requestFingerprint(request.headers)
  const challengeConfigured=Boolean(process.env.NEWSLETTER_TURNSTILE_SECRET_KEY||process.env.NEXT_PUBLIC_NEWSLETTER_TURNSTILE_SITE_KEY)
  const singleOptIn=process.env.NEWSLETTER_OPT_IN_MODE!=='double'
  if((singleOptIn||confirmationEnabled())&&(!fingerprint||!process.env.NEWSLETTER_TURNSTILE_SECRET_KEY||!process.env.NEXT_PUBLIC_NEWSLETTER_TURNSTILE_SITE_KEY))return json('Subscription verification is temporarily unavailable.',503)
  if(challengeConfigured&&!(await verifyNewsletterChallenge(data.challenge)))return json('Please complete the security verification and try again.',400)
  const db=createServiceRoleClient()
  const {data:existing,error:existingError}=await db.from('evo_newsletter_subscribers').select('status,unsubscribed_at,provider_suppression_pending,provider_suppression_reason').eq('email',email).maybeSingle()
  if(existingError)return json('Subscription unavailable. Please try again later.',503)
  if(existing?.status==='confirmed'&&!existing.unsubscribed_at&&!existing.provider_suppression_pending&&!existing.provider_suppression_reason)return json('You are already subscribed to The Evolution Brief.',200,true)
  const {data:allowed,error:limitError}=await db.rpc('claim_newsletter_request',{p_fingerprint:fingerprint??'0'.repeat(64)})
  if(limitError)return json('Subscription unavailable. Please try again later.',503)
  if(allowed!==true)return json('Too many requests. Please try again later.',429)
  if(singleOptIn){
   const now=new Date().toISOString()
   // confirmed_at is the activation timestamp; v3-single denotes consent without inbox ownership verification.
   const activation={status:'confirmed',consent_version:'v3-single',consent_at:now,confirmed_at:now,source}
   const {error:insertError}=await db.from('evo_newsletter_subscribers').upsert({email,...activation,unsubscribe_hash:digest(token())},{onConflict:'email',ignoreDuplicates:true})
   if(insertError)return json('Subscription unavailable. Please try again later.',503)
   // Only a fresh submission can activate an old pending request. Never reactivate a withdrawn or suppressed address.
   const {error:updateError}=await db.from('evo_newsletter_subscribers').update({...activation,confirmation_hash:null,confirmation_expires_at:null}).eq('email',email).eq('status','pending').is('unsubscribed_at',null).eq('provider_suppression_pending',false).is('provider_suppression_reason',null)
   if(updateError)return json('Subscription unavailable. Please try again later.',503)
   const {data:active,error:activeError}=await db.from('evo_newsletter_subscribers').select('status,unsubscribed_at,provider_suppression_pending,provider_suppression_reason').eq('email',email).maybeSingle()
   if(activeError)return json('Subscription unavailable. Please try again later.',503)
   const subscribed=active?.status==='confirmed'&&!active.unsubscribed_at&&!active.provider_suppression_pending&&!active.provider_suppression_reason
   return json(subscribed?'Welcome to the Evolution. Your subscription is active.':'This address is currently unsubscribed or suppressed. Please contact support if you want to rejoin.',200,subscribed)
  }
  if(confirmationEnabled()){
   const confirmation=token(),unsubscribe=token()
   const {data:claimed,error}=await db.rpc('claim_newsletter_confirmation',{p_email:email,p_source:source,p_hash:digest(confirmation),p_unsubscribe:digest(unsubscribe)})
   if(error)return json('Subscription unavailable. Please try again later.',503)
   if(claimed){
    try{await sendConfirmation(email,confirmation,unsubscribe)}
    catch{return json('Confirmation could not be sent. Please try again in 15 minutes.',503)}
   }
   return json('If eligible, you will receive a confirmation email. Check your inbox and spam folder.')
  }
  const {error} = await db.from('evo_newsletter_subscribers').upsert({email,source,consent_version:'v1'}, {onConflict:'email',ignoreDuplicates:true})
  if(error) return json('Subscription unavailable. Please try again later.',503)
  return json('Thank you. Your request is recorded. Please return to subscribe again when confirmation is available.')
 } catch { return json('Subscription unavailable. Please try again later.',503) }
}
