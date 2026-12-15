import {NextRequest,NextResponse} from 'next/server'
import {createHash,timingSafeEqual} from 'node:crypto'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {parseProviderEvent} from '@/lib/newsletter-events'
export const runtime='nodejs'
export async function POST(request:NextRequest){
 const secret=process.env.BREVO_NEWSLETTER_WEBHOOK_SECRET
 const actual=Buffer.from(request.headers.get('authorization')??''),expected=Buffer.from('Bearer '+(secret??''))
 if(!secret||secret.length<32||actual.length!==expected.length||!timingSafeEqual(actual,expected))return NextResponse.json({error:'Unauthorized'},{status:401})
 try{
 const reader=request.body?.getReader()
 if(!reader)return NextResponse.json({error:'Invalid body'},{status:400})
 const decoder=new TextDecoder();let raw='',bytes=0
 while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>32768){await reader.cancel();return NextResponse.json({error:'Body too large'},{status:413})}raw+=decoder.decode(value,{stream:true})}
 raw+=decoder.decode()
 const parsed=parseProviderEvent(JSON.parse(raw))
 if(!parsed)return NextResponse.json({status:'ignored'})
 const key=createHash('sha256').update(JSON.stringify(parsed)).digest('hex')
 const {data,error}=await createServiceRoleClient().rpc('record_newsletter_provider_event',{p_key:key,p_campaign:parsed.campaign,p_email:parsed.email,p_event:parsed.event,p_at:parsed.at})
 if(error)return NextResponse.json({error:'Event storage unavailable'},{status:503})
 return NextResponse.json({status:data})
 }catch{return NextResponse.json({error:'Invalid event'},{status:400})}
}
