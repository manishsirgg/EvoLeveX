'use server'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {syncCampaignStats} from '@/lib/newsletter-analytics-sync'
import {redirect} from 'next/navigation'
export async function refreshStats(form:FormData){
 await requireAdmin()
 const base='/admin/newsletter/analytics?result=',id=String(form.get('id')??'')
 if(!/^[0-9a-f-]{36}$/i.test(id))redirect(base+'error')
 const db=createServiceRoleClient(),{data,error}=await db.from('evo_newsletter_campaigns').select('provider_id').eq('id',id).single()
 if(error||!data?.provider_id)redirect(base+'lookup_error')
 redirect(base+await syncCampaignStats(db,id,data.provider_id))
}
