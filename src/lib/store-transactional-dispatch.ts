import 'server-only'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {isStoreMessageEvent,storeMessageContent} from '@/lib/store-transactional-content'

export async function dispatchStoreTransactionalMessages(){
 const key=process.env.BREVO_API_KEY,sender=process.env.NEWSLETTER_SENDER_EMAIL
 if(!key||!sender)return {status:'not_configured',submitted:0,review:0}
 const db=createServiceRoleClient()
 let submitted=0,review=0
 // A timed-out or interrupted provider submission has an ambiguous outcome.
 // Never automatically resend a claimed message.
 const stale=await db.from('evo_store_transactional_messages').update({state:'needs_review',reason:'interrupted_submission',finished_at:new Date().toISOString()}).eq('state','sending').lt('claimed_at',new Date(Date.now()-600000).toISOString())
 if(stale.error)return {status:'unavailable',submitted,review}
 const pending=await db.from('evo_store_transactional_messages').select('id,order_id,event').eq('state','pending').order('created_at').limit(3)
 if(pending.error)return {status:'unavailable',submitted,review}
 for(const row of pending.data??[]){
  const claim=await db.from('evo_store_transactional_messages').update({state:'sending',claimed_at:new Date().toISOString()}).eq('id',row.id).eq('state','pending').select('id').maybeSingle()
  if(claim.error||!claim.data)continue
  const finish=async(state:'submitted'|'needs_review'|'skipped',reason:string|null,providerId:string|null=null)=>{
   const result=await db.from('evo_store_transactional_messages').update({state,reason,provider_message_id:providerId,finished_at:new Date().toISOString()}).eq('id',row.id).eq('state','sending').select('id').maybeSingle()
   return !result.error&&Boolean(result.data)
  }
  try{
   if(!isStoreMessageEvent(row.event)){await finish('needs_review','invalid_event');review++;continue}
   const order=await db.from('orders').select('id,user_id,total_amount,currency').eq('id',row.order_id).maybeSingle()
   if(order.error||!order.data){await finish('needs_review','order_lookup');review++;continue}
   const user=await db.auth.admin.getUserById(order.data.user_id)
   if(user.error){await finish('needs_review','recipient_lookup');review++;continue}
   const email=user.data.user?.email
   if(!email||!user.data.user?.email_confirmed_at){await finish('skipped','no_verified_email');continue}
   const content=storeMessageContent(row.event,order.data.id,String(order.data.total_amount),String(order.data.currency).trim())
   const response=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':key,'Content-Type':'application/json',accept:'application/json'},body:JSON.stringify({sender:{name:'EvoLeveX',email:sender},to:[{email}],...content,tags:['evo-store-transactional',row.id]}),signal:AbortSignal.timeout(8000)})
   if(!response.ok){await finish('needs_review','provider_http_'+response.status);review++;continue}
   const body=await response.json()
   if(typeof body.messageId!=='string'||!body.messageId){await finish('needs_review','provider_receipt_missing');review++;continue}
   if(await finish('submitted',null,body.messageId))submitted++;else review++
  }catch{await finish('needs_review','submission_uncertain');review++}
 }
 return {status:review?'review_required':'ok',submitted,review}
}
