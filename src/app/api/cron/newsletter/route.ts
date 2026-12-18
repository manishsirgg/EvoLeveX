import {NextRequest,NextResponse} from 'next/server'
import {timingSafeEqual} from 'node:crypto'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {dispatchCampaign,marketingEnabled} from '@/lib/newsletter-marketing'
import {syncDueCampaignStats} from '@/lib/newsletter-analytics-sync'
import {dispatchStoreTransactionalMessages} from '@/lib/store-transactional-dispatch'
export const dynamic='force-dynamic'
export const maxDuration=300
export async function GET(request:NextRequest){
 const secret=process.env.NEWSLETTER_CRON_SECRET
 const actual=Buffer.from(request.headers.get('authorization')??''),expected=Buffer.from('Bearer '+(secret??''))
 if(!secret||actual.length!==expected.length||!timingSafeEqual(actual,expected))return NextResponse.json({error:'Unauthorized'},{status:401})
 // Transactional mail is independent of newsletter campaign consent, state and dispatch.
 let storeMessages={status:'unavailable',submitted:0,review:0}
 try{storeMessages=await dispatchStoreTransactionalMessages()}catch{/* Keep the existing scheduler available. */}
 const db=createServiceRoleClient(),invocation=crypto.randomUUID()
 const start=await db.from('evo_newsletter_scheduler_state').update({invocation_id:invocation,last_started_at:new Date().toISOString(),last_result:'running'}).eq('id',1).select('id').single()
 if(start.error||!start.data)return NextResponse.json({error:'Scheduler telemetry unavailable'},{status:503})
 let result='error',status=200
 try{
 const quarantine=await db.rpc('quarantine_stale_newsletter_workers')
 if(quarantine.error)throw new Error('Recovery unavailable')
 if(quarantine.data>0)result='quarantined'
 else if(!marketingEnabled())result='disabled'
 else {
 const review=await db.from('evo_newsletter_campaigns').select('id',{count:'exact',head:true}).eq('status','needs_review')
 if(review.error)throw new Error('Review lookup unavailable')
 if(review.count!==0)result='review_required'
 else {
 const active=await db.from('evo_newsletter_campaigns').select('id,worker_token').eq('status','dispatching').maybeSingle()
 if(active.error)throw new Error('Dispatch lookup unavailable')
 if(active.data)result=active.data.worker_token?'busy':await dispatchCampaign(active.data.id)
 else {
 const {data,error}=await db.from('evo_newsletter_campaigns').select('id').eq('status','planned').not('approved_at','is',null).lte('scheduled_at',new Date().toISOString()).order('scheduled_at').limit(1)
 if(error)throw new Error('Campaign lookup unavailable')
 result=data?.[0]?await dispatchCampaign(data[0].id):'idle'
 }
 }
 }
 }catch{status=503;result='error'}
 const finish=await db.from('evo_newsletter_scheduler_state').update({last_finished_at:new Date().toISOString(),last_result:result}).eq('id',1).eq('invocation_id',invocation)
 if(finish.error)return NextResponse.json({error:'Scheduler outcome recording failed'},{status:503})
 // Dispatch retains priority; analytics cannot change dispatch outcome.
 let analytics:{status:string,updated:number,failed:number}={status:'deferred',updated:0,failed:0}
 if(result==='idle'||result==='disabled')try{analytics=await syncDueCampaignStats(db)}catch{analytics={status:'error',updated:0,failed:0}}
 return NextResponse.json({status:result,analytics,storeMessages},{status})
}
