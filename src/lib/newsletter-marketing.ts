import 'server-only'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {parseDesign,renderNewsletter} from '@/lib/newsletter-design'
const limit=20
export function marketingEnabled(){
 const folder=Number(process.env.BREVO_NEWSLETTER_FOLDER_ID)
 return process.env.NEWSLETTER_MARKETING_ENABLED==='true'&&Boolean(process.env.BREVO_API_KEY&&process.env.NEWSLETTER_SENDER_EMAIL)&&Number.isSafeInteger(folder)&&folder>0
}
async function api(path:string,method='GET',body?:unknown,allowMissing=false){
 const key=process.env.BREVO_API_KEY
 if(!key)throw new Error('provider configuration')
 const r=await fetch('https://api.brevo.com/v3'+path,{method,headers:{'api-key':key,'Content-Type':'application/json',accept:'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(5000)})
 if(r.status===404&&allowMissing)return null
 if(!r.ok)throw new Error('provider request rejected')
 if(r.status===204)return {}
 return r.json()
}
function positiveId(value:unknown):number{
 if(typeof value!=='number'||!Number.isSafeInteger(value)||value<=0)throw new Error('provider identifier invalid')
 return value
}
export async function suppressMarketingContact(email:string){
 if(!process.env.BREVO_API_KEY)return
 const path='/contacts/'+encodeURIComponent(email)
 const contact=await api(path,'GET',undefined,true)
 if(contact)await api(path,'PUT',{emailBlacklisted:true})
}
export async function dispatchCampaign(id:string){
 if(!marketingEnabled())return 'disabled'
 const db=createServiceRoleClient()
 const now=new Date().toISOString()
 const claim=await db.from('evo_newsletter_campaigns').update({status:'dispatching'}).eq('id',id).eq('status','planned').not('approved_at','is',null).lte('scheduled_at',now).select('id,title,subject,design,audience_source').maybeSingle()
 if(claim.error||!claim.data)return 'conflict'
 const campaign=claim.data
 let stage='audience_validation'
 try{
 const design=parseDesign(campaign.design)
 if(!design)throw new Error('invalid design')
 const pending=await db.from('evo_newsletter_subscribers').select('id',{count:'exact',head:true}).eq('provider_suppression_pending',true)
 if(pending.error||pending.count!==0)throw new Error('suppression reconciliation required')
 let query=db.from('evo_newsletter_subscribers').select('id,email').eq('status','confirmed').not('confirmed_at','is',null)
 if(campaign.audience_source)query=query.eq('source',campaign.audience_source)
 const audience=await query.order('id').limit(limit+1)
 if(audience.error||!audience.data?.length||audience.data.length>limit)throw new Error('pilot audience must contain 1–20 confirmed subscribers')
 const eligible:string[]=[]
 stage='provider_contact_check'
 for(const row of audience.data){
 const path='/contacts/'+encodeURIComponent(row.email)
 const contact=await api(path,'GET',undefined,true)
 if(contact){
 // Preserve all provider suppression signals; never unblock or resubscribe.
 if(contact.emailBlacklisted!==false||!Array.isArray(contact.listIds)||!Array.isArray(contact.listUnsubscribed)||contact.listUnsubscribed.length)continue
 }else{
 await api('/contacts','POST',{email:row.email,updateEnabled:false})
 }
 eligible.push(row.email)
 }
 if(!eligible.length)throw new Error('no eligible contacts')
 stage='create_list'
 const list=positiveId((await api('/contacts/lists','POST',{name:'EvoLeveX '+id,folderId:Number(process.env.BREVO_NEWSLETTER_FOLDER_ID)})).id)
 const savedList=await db.from('evo_newsletter_campaigns').update({provider_list_id:list}).eq('id',id).eq('status','dispatching').select('id').single()
 if(savedList.error)throw new Error('list record unavailable')
 stage='populate_list'
 const added=await api('/contacts/lists/'+list+'/contacts/add','POST',{emails:eligible})
 if(!Array.isArray(added?.contacts?.success)||added.contacts.success.length!==eligible.length||added.contacts.failure?.length)throw new Error('list population incomplete')
 stage='create_campaign'
 const html=renderNewsletter(campaign.title,design).replace('Preview only — unsubscribe link added by delivery integration.','Infinity Global Advisory · G3 Market Road, Near Bus Stand, Chhatarpur, Madhya Pradesh 471001, India<br><a href="{{ unsubscribe }}" style="color:inherit">Unsubscribe</a>')
 if(!html.includes('href="{{ unsubscribe }}"'))throw new Error('unsubscribe footer missing')
 // Prevent editorial text from injecting provider template expressions.
 if(/[{}]/.test(html.replace('{{ unsubscribe }}',''))||/[{}]/.test(campaign.subject)||/[{}]/.test(design.preheader))throw new Error('unsupported template characters')
 const remote=positiveId((await api('/emailCampaigns','POST',{name:'EvoLeveX '+id,sender:{name:'EvoLeveX',email:process.env.NEWSLETTER_SENDER_EMAIL},subject:campaign.subject,htmlContent:html,previewText:design.preheader||undefined,recipients:{listIds:[list]}})).id)
 const recorded=await db.from('evo_newsletter_campaigns').update({provider_id:String(remote),audience_count:eligible.length}).eq('id',id).eq('status','dispatching').select('id').single()
 if(recorded.error)throw new Error('provider campaign record unavailable')
 stage='final_consent_check'
 const local=await db.from('evo_newsletter_subscribers').select('email').in('email',eligible).eq('status','confirmed').not('confirmed_at','is',null)
 if(local.error||local.data?.length!==eligible.length)throw new Error('consent changed')
 const listCheck=await api('/contacts/lists/'+list+'/contacts?limit=50&offset=0')
 const expected=new Set(eligible)
 if(!Array.isArray(listCheck?.contacts)||listCheck.contacts.length!==eligible.length||listCheck.contacts.some((c:{email:string,emailBlacklisted:boolean})=>!expected.has(c.email)||c.emailBlacklisted!==false))throw new Error('provider audience changed')
 stage='send_request'
 await api('/emailCampaigns/'+remote+'/sendNow','POST')
 stage='record_submission'
 const done=await db.from('evo_newsletter_campaigns').update({status:'submitted',submitted_at:new Date().toISOString()}).eq('id',id).eq('status','dispatching').select('id').single()
 if(done.error)throw new Error('submission record unavailable')
 return 'submitted'
 }catch{
 await db.from('evo_newsletter_campaigns').update({status:'needs_review',review_reason:stage}).eq('id',id).eq('status','dispatching')
 return 'review'
 }
}
