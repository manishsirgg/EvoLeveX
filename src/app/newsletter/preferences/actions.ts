'use server'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {suppressMarketingContact} from '@/lib/newsletter-marketing'
import {digest} from '@/lib/newsletter-brevo'
import {redirect} from 'next/navigation'
export async function changePreference(form:FormData){
 const token=String(form.get('token')??''),mode=String(form.get('mode')??'')
 let result='invalid'
 if(/^[a-f0-9]{64}$/.test(token)&&['confirm','unsubscribe'].includes(mode)){
 const db=createServiceRoleClient(),now=new Date().toISOString()
 const response=mode==='confirm'?await db.from('evo_newsletter_subscribers').update({status:'confirmed',confirmed_at:now,confirmation_hash:null,confirmation_expires_at:null}).eq('confirmation_hash',digest(token)).eq('status','pending').gt('confirmation_expires_at',now).select('id,email').maybeSingle():await db.from('evo_newsletter_subscribers').update({status:'unsubscribed',unsubscribed_at:now,confirmation_hash:null,confirmation_expires_at:null}).eq('unsubscribe_hash',digest(token)).select('id,email').maybeSingle()
 if(!response.error&&response.data){result=mode==='confirm'?'confirmed':'unsubscribed';if(mode==='unsubscribe'){try{await suppressMarketingContact(response.data.email)}catch{console.error('Newsletter suppression reconciliation required')}}}
 }
 redirect('/newsletter/preferences?result='+result)
}
