import 'server-only'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {providerStats} from '@/lib/newsletter-audience'
type DB=ReturnType<typeof createServiceRoleClient>
export async function syncCampaignStats(db:DB,id:string,providerId:unknown){
 const key=process.env.BREVO_API_KEY
 if(!key)return 'disabled'
 if(!/^\d+$/.test(String(providerId??'')))return 'lookup_error'
 const started=new Date().toISOString()
 let stats:ReturnType<typeof providerStats>=null
 try{
 const r=await fetch('https://api.brevo.com/v3/emailCampaigns/'+String(providerId)+'?statistics=globalStats&excludeHtmlContent=true',{headers:{'api-key':key,accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(10000)})
 if(!r.ok)return r.status===401||r.status===403?'provider_auth':r.status===429?'provider_limit':r.status===404?'provider_missing':'provider_error'
 const v=await r.json()
 stats=providerStats(v.statistics?.globalStats)
 }catch{return 'provider_error'}
 if(!stats)return 'no_stats'
 // Avoid overwriting a snapshot from a newer concurrent request.
 const {data,error}=await db.from('evo_newsletter_campaigns').update({provider_stats:stats,stats_synced_at:started}).eq('id',id).eq('provider_id',String(providerId)).or('stats_synced_at.is.null,stats_synced_at.lt.'+started).select('id').maybeSingle()
 return error?'storage_error':data?'saved':'superseded'
}
export async function syncDueCampaignStats(db:DB){
 if(!process.env.BREVO_API_KEY)return {status:'disabled',updated:0,failed:0}
 const now=Date.now(),cutoff=new Date(now-15*60_000).toISOString(),recent=new Date(now-30*86400_000).toISOString()
 const {data,error}=await db.from('evo_newsletter_campaigns').select('id,provider_id,stats_synced_at').eq('status','submitted').not('provider_id','is',null).or('stats_synced_at.is.null,and(created_at.gte.'+recent+',stats_synced_at.lt.'+cutoff+')').order('stats_synced_at',{ascending:true,nullsFirst:true}).order('created_at',{ascending:false}).limit(3)
 if(error)return {status:'lookup_error',updated:0,failed:0}
 let updated=0,failed=0,lastError=''
 for(const c of data??[]){
 const result=await syncCampaignStats(db,c.id,c.provider_id)
 if(result==='saved')updated++
 else if(result!=='superseded'){failed++;lastError=result;if(result==='provider_auth'||result==='provider_limit')break}
 }
 return {status:failed?lastError:updated?'saved':'idle',updated,failed}
}
