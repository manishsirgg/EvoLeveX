'use server'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {providerStats} from '@/lib/newsletter-audience'
import {redirect} from 'next/navigation'
export async function refreshStats(form:FormData){
 await requireAdmin()
 const base='/admin/newsletter/analytics?result=',id=String(form.get('id')??''),key=process.env.BREVO_API_KEY
 if(!key)redirect(base+'disabled')
 if(!/^[0-9a-f-]{36}$/i.test(id))redirect(base+'error')
 const db=createServiceRoleClient(),{data}=await db.from('evo_newsletter_campaigns').select('provider_id').eq('id',id).single()
 if(!data?.provider_id||!/^\d+$/.test(data.provider_id))redirect(base+'error')
 let stats=null
 try{const r=await fetch('https://api.brevo.com/v3/emailCampaigns/'+data.provider_id,{headers:{'api-key':key,accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(10000)});if(r.ok){const v=await r.json();stats=providerStats(v.statistics?.globalStats)}}catch{}
 if(!stats)redirect(base+'error')
 const {error}=await db.from('evo_newsletter_campaigns').update({provider_stats:stats,stats_synced_at:new Date().toISOString()}).eq('id',id)
 redirect(base+(error?'error':'saved'))
}
