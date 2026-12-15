'use server'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {audienceSource} from '@/lib/newsletter-audience'
import {readyEdition,scheduledTime} from '@/lib/newsletter-campaign-plan'
import {renderNewsletter,plainText,parseDesign} from '@/lib/newsletter-design'
import {redirect} from 'next/navigation'
const base='/admin/newsletter/campaigns'
const validId=(v:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
export async function planCampaign(form:FormData){
 const user=await requireAdmin()
 const id=String(form.get('edition')??''),mode=String(form.get('mode')??''),time=String(form.get('time')??'')
 const source=audienceSource(form.get('source'))
 const at=mode==='later'?scheduledTime(time):null
 if(!validId(id)||!['later','now'].includes(mode)||(mode==='later'&&!at))redirect(base+'?result=invalid')
 const db=createServiceRoleClient()
 const {data,error}=await db.from('evo_newsletter_editions').select('title,subject,status,design').eq('id',id).single()
 const snapshot=data&&!error?readyEdition(data):null
 if(!snapshot)redirect(base+'?result=invalid')
 const inserted=await db.from('evo_newsletter_campaigns').insert({...snapshot,edition_id:id,audience_source:source,scheduled_at:at??new Date().toISOString(),created_by:user.id})
 redirect(base+'?result='+(inserted.error?'conflict':'planned'))
}
export async function cancelCampaign(form:FormData){
 await requireAdmin()
 const id=String(form.get('id')??'')
 if(!validId(id))redirect(base+'?result=invalid')
 const {data,error}=await createServiceRoleClient().from('evo_newsletter_campaigns').update({status:'cancelled'}).eq('id',id).eq('status','planned').select('id').maybeSingle()
 redirect(base+'?result='+(!error&&data?'cancelled':'conflict'))
}
export async function sendTest(form:FormData){
 const user=await requireAdmin()
 const id=String(form.get('edition')??''),recipient=process.env.NEWSLETTER_TEST_EMAIL,key=process.env.BREVO_API_KEY,sender=process.env.NEWSLETTER_SENDER_EMAIL
 if(process.env.NEWSLETTER_TEST_SEND_ENABLED!=='true'||!recipient||!key||!sender)redirect(base+'?result=disabled')
 if(!validId(id))redirect(base+'?result=invalid')
 const db=createServiceRoleClient()
 const {data}=await db.from('evo_newsletter_editions').select('title,subject,design').eq('id',id).single()
 const design=parseDesign(data?.design)
 if(!data||!design||!plainText(design).trim())redirect(base+'?result=invalid')
 const claim=await db.from('evo_newsletter_test_sends').insert({edition_id:id,requested_by:user.id}).select('id').single()
 if(claim.error||!claim.data)redirect(base+'?result=conflict')
 let accepted=false
 let messageId:string|null=null
 try{
 const response=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':key,'Content-Type':'application/json'},body:JSON.stringify({sender:{name:'EvoLeveX',email:sender},to:[{email:recipient}],subject:'[TEST] '+data.subject,htmlContent:renderNewsletter(data.title,design),textContent:'INTERNAL TEST ONLY\n\n'+plainText(design)}),signal:AbortSignal.timeout(10000)})
 if(response.ok){const body=await response.json();if(typeof body.messageId==='string'){accepted=true;messageId=body.messageId}}
 }catch{}
 const recorded=await db.from('evo_newsletter_test_sends').update({status:accepted?'accepted':'needs_review',provider_message_id:messageId}).eq('id',claim.data.id)
 redirect(base+'?result='+(accepted&&!recorded.error?'testaccepted':'review'))
}

export async function approveCampaign(form:FormData){
 const user=await requireAdmin()
 const id=String(form.get('id')??'')
 if(!validId(id)||form.get('confirm')!=='on')redirect(base+'?result=invalid')
 const {data,error}=await createServiceRoleClient().from('evo_newsletter_campaigns').update({approved_at:new Date().toISOString(),approved_by:user.id}).eq('id',id).eq('status','planned').is('approved_at',null).select('id').maybeSingle()
 redirect(base+'?result='+(!error&&data?'approved':'conflict'))
}
