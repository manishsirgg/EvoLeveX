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
 const db=createServiceRoleClient(),{data,error:lookupError}=await db.from('evo_newsletter_campaigns').select('provider_id').eq('id',id).single()
 if(lookupError||!data?.provider_id||!/^\d+$/.test(String(data.provider_id)))redirect(base+'lookup_error')
 let stats:ReturnType<typeof providerStats>=null
 let failure='provider_error'
 try{
 const r=await fetch('https://api.brevo.com/v3/emailCampaigns/'+data.provider_id+'?statistics=globalStats&excludeHtmlContent=true',{headers:{'api-key':key,accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(10000)})
 if(r.ok){const v=await r.json();stats=providerStats(v.statistics?.globalStats);failure='no_stats'}
 else if(r.status===401||r.status===403)failure='provider_auth'
 else if(r.status===429)failure='provider_limit'
 else if(r.status===404)failure='provider_missing'
 }catch{failure='provider_error'}
 if(!stats)redirect(base+failure)
 const {data:updated,error}=await db.from('evo_newsletter_campaigns').update({provider_stats:stats,stats_synced_at:new Date().toISOString()}).eq('id',id).select('id').single()
 redirect(base+(error||!updated?'storage_error':'saved'))
}
