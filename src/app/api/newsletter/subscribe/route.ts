import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import {audienceSource} from '@/lib/newsletter-audience'
import {confirmationEnabled,token,digest,sendConfirmation} from '@/lib/newsletter-brevo'

export async function POST(request: NextRequest) {
 const json = (message: string, status = 200) => NextResponse.json({message}, {status, headers: {'Cache-Control':'no-store'}})
 if (request.headers.get('origin') !== request.nextUrl.origin) return json('Invalid request.',403)
 if (!request.headers.get('content-type')?.startsWith('application/json')) return json('Invalid request.',415)
 try {
  const raw = await request.text()
  if (raw.length > 4096) return json('Invalid request.',400)
  const data = JSON.parse(raw)
  if (!data || typeof data !== 'object' || data.consent !== true) return json('Please provide consent.',400)
  if (data.website) return json('Thank you for your interest.')
  const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json('Enter a valid email address.',400)
  const source = audienceSource(data.source)??'newsletter'
  if(confirmationEnabled()){
   const confirmation=token(),unsubscribe=token()
   const db=createServiceRoleClient()
   const {data:claimed,error}=await db.rpc('claim_newsletter_confirmation',{p_email:email,p_source:source,p_hash:digest(confirmation),p_unsubscribe:digest(unsubscribe)})
   if(error)return json('Subscription unavailable. Please try again later.',503)
   if(claimed){
    try{await sendConfirmation(email,confirmation,unsubscribe)}
    catch{return json('Confirmation could not be sent. Please try again in 15 minutes.',503)}
   }
   return json('If eligible, you will receive a confirmation email. Check your inbox and spam folder.')
  }
  const {error} = await createServiceRoleClient().from('evo_newsletter_subscribers').upsert({email,source,consent_version:'v1'}, {onConflict:'email',ignoreDuplicates:true})
  if(error) return json('Subscription unavailable. Please try again later.',503)
  return json('Thank you. Your request has been recorded. Email confirmation will follow when newsletter delivery launches.')
 } catch { return json('Subscription unavailable. Please try again later.',503) }
}
