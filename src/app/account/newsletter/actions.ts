'use server'
import {redirect} from 'next/navigation'
import {createClient} from '@/lib/supabase/server'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {suppressMarketingContact} from '@/lib/newsletter-marketing'
export async function withdrawNewsletter(){
 const {data:{user}}=await (await createClient()).auth.getUser()
 if(!user?.email||!user.email_confirmed_at)redirect('/account/newsletter?result=error')
 const email=user.email.trim().toLowerCase(),db=createServiceRoleClient()
 const {data,error}=await db.from('evo_newsletter_subscribers').update({status:'unsubscribed',unsubscribed_at:new Date().toISOString(),confirmation_hash:null,confirmation_expires_at:null,provider_suppression_pending:true}).eq('email',email).select('id').maybeSingle()
 if(error||!data)redirect('/account/newsletter?result=error')
 if(process.env.BREVO_API_KEY){try{await suppressMarketingContact(email);await db.from('evo_newsletter_subscribers').update({provider_suppression_pending:false}).eq('id',data.id).eq('status','unsubscribed')}catch{}}
 redirect('/account/newsletter?result=withdrawn')
}
