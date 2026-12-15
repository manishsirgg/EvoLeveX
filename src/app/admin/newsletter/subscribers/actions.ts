'use server'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {suppressMarketingContact} from '@/lib/newsletter-marketing'
import {redirect} from 'next/navigation'
export async function reconcileSuppression(form:FormData){
 await requireAdmin()
 const base='/admin/newsletter/subscribers?result=',id=String(form.get('id')??'')
 if(!process.env.BREVO_API_KEY||!/^([0-9a-f-]{36})$/i.test(id))redirect(base+'unavailable')
 const db=createServiceRoleClient()
 const {data,error}=await db.from('evo_newsletter_subscribers').select('email,status,provider_suppression_pending').eq('id',id).single()
 if(error||!data||data.status!=='unsubscribed'||!data.provider_suppression_pending)redirect(base+'unavailable')
 try{await suppressMarketingContact(data.email)}catch{redirect(base+'unavailable')}
 const updated=await db.from('evo_newsletter_subscribers').update({provider_suppression_pending:false}).eq('id',id).eq('status','unsubscribed').select('id').maybeSingle()
 redirect(base+(!updated.error&&updated.data?'resolved':'unavailable'))
}
