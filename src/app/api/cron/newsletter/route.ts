import {NextRequest,NextResponse} from 'next/server'
import {timingSafeEqual} from 'node:crypto'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {dispatchCampaign,marketingEnabled} from '@/lib/newsletter-marketing'
export const dynamic='force-dynamic'
export const maxDuration=300
export async function GET(request:NextRequest){
 const secret=process.env.CRON_SECRET
 const actual=Buffer.from(request.headers.get('authorization')??''),expected=Buffer.from('Bearer '+(secret??''))
 if(!secret||actual.length!==expected.length||!timingSafeEqual(actual,expected))return NextResponse.json({error:'Unauthorized'},{status:401})
 if(!marketingEnabled())return NextResponse.json({status:'disabled'})
 const db=createServiceRoleClient()
 const active=await db.from('evo_newsletter_campaigns').select('id,worker_token').eq('status','dispatching').maybeSingle()
 if(active.error)return NextResponse.json({error:'Dispatch lookup unavailable'},{status:503})
 if(active.data)return NextResponse.json({status:active.data.worker_token?'busy_or_review':await dispatchCampaign(active.data.id)})
 const {data,error}=await db.from('evo_newsletter_campaigns').select('id').eq('status','planned').not('approved_at','is',null).lte('scheduled_at',new Date().toISOString()).order('scheduled_at').limit(1)
 if(error)return NextResponse.json({error:'Campaign lookup unavailable'},{status:503})
 return NextResponse.json({status:data?.[0]?await dispatchCampaign(data[0].id):'idle'})
}
