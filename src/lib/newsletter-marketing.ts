import 'server-only'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {parseDesign,renderNewsletter} from '@/lib/newsletter-design'
import {launchAuthorized} from '@/lib/newsletter-launch'
const batchSize=10
export const marketingWindowLimit=250
// Brevo's listUnsubscribed field is optional. Explicit suppressions always win.
export function providerContactEligible(contact:Record<string,unknown>){
 return contact.emailBlacklisted===false&&Array.isArray(contact.listIds)&&(contact.listUnsubscribed===undefined||(Array.isArray(contact.listUnsubscribed)&&contact.listUnsubscribed.length===0))
}
export async function marketingUsage(){
 const db=createServiceRoleClient()
 const {data,error,count}=await db.from('evo_newsletter_campaigns').select('audience_count',{count:'exact'}).eq('status','submitted').gte('submitted_at',new Date(Date.now()-86400000).toISOString()).limit(251)
 if(error||!data||count!==data.length||data.some(x=>!Number.isSafeInteger(x.audience_count)||x.audience_count<=0))throw new Error('marketing usage unavailable')
 return data.reduce((sum,x)=>sum+x.audience_count,0)
}
export async function providerReadiness(){
 try{
 const folder=Number(process.env.BREVO_NEWSLETTER_FOLDER_ID)
 const result=await api('/contacts/folders/'+folder)
 return {connected:true,folderMatches:result?.id===folder,folderName:typeof result?.name==='string'?result.name:null}
 }catch{return {connected:false,folderMatches:false,folderName:null}}
}
export function marketingEnabled(){
 const folder=Number(process.env.BREVO_NEWSLETTER_FOLDER_ID)
 return launchAuthorized()&&process.env.NEWSLETTER_MARKETING_ENABLED==='true'&&Boolean(process.env.BREVO_API_KEY&&process.env.NEWSLETTER_SENDER_EMAIL)&&Number.isSafeInteger(folder)&&folder>0
}
async function api(path:string,method='GET',body?:unknown,allowMissing=false){
 const key=process.env.BREVO_API_KEY
 if(!key)throw new Error('provider configuration')
 const r=await fetch('https://api.brevo.com/v3'+path,{method,headers:{'api-key':key,'Content-Type':'application/json',accept:'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(5000)})
 if(r.status===404&&allowMissing)return null
 if(!r.ok)throw new Error('provider request rejected')
 const raw=await r.text()
 return raw.trim()?JSON.parse(raw):{}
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
 const db=createServiceRoleClient(),worker=crypto.randomUUID(),now=new Date().toISOString()
 const claimed=await db.from('evo_newsletter_campaigns').update({status:'dispatching',dispatch_phase:'snapshot',worker_token:worker,worker_started_at:now}).eq('id',id).eq('status','planned').not('approved_at','is',null).lte('scheduled_at',now).select('*').maybeSingle()
 if(claimed.error)return 'conflict'
 const resumed=claimed.data?claimed:await db.from('evo_newsletter_campaigns').update({worker_token:worker,worker_started_at:now}).eq('id',id).eq('status','dispatching').is('worker_token',null).select('*').maybeSingle()
 if(resumed.error||!resumed.data)return 'conflict'
 const c=resumed.data
 let stage=c.dispatch_phase??'unknown'
 const patch=async(values:Record<string,unknown>)=>{
 const x=await db.from('evo_newsletter_campaigns').update(values).eq('id',id).eq('worker_token',worker).eq('status','dispatching').select('id').single()
 if(x.error||!x.data)throw new Error('worker record unavailable')
 }
 const release=async(values:Record<string,unknown>={})=>patch({...values,worker_token:null,worker_started_at:null})
 const checkSuppression=async()=>{
 const pending=await db.from('evo_newsletter_subscribers').select('id',{count:'exact',head:true}).eq('provider_suppression_pending',true)
 if(pending.error||pending.count!==0)throw new Error('suppression reconciliation required')
 }
 try{
 await checkSuppression()
 const design=parseDesign(c.design)
 if(!design)throw new Error('invalid design')
 if(stage==='snapshot'){
 const snapshot=await db.rpc('snapshot_newsletter_audience',{p_campaign:id,p_worker:worker})
 if(snapshot.error)throw new Error('snapshot failed')
 await release()
 return 'progress'
 }
 if(stage==='prepare'){
 const list=c.provider_list_id?positiveId(c.provider_list_id):positiveId((await api('/contacts/lists','POST',{name:'EvoLeveX '+id,folderId:Number(process.env.BREVO_NEWSLETTER_FOLDER_ID)})).id)
 if(!c.provider_list_id)await patch({provider_list_id:list})
 const batch=await db.from('evo_newsletter_campaign_recipients').select('subscriber_id,email').eq('campaign_id',id).eq('state','pending').order('subscriber_id').limit(batchSize)
 if(batch.error)throw new Error('batch unavailable')
 if(!batch.data?.length){await release({dispatch_phase:'finalize'});return 'progress'}
 const eligible:string[]=[],included:string[]=[],excluded:string[]=[]
 for(const row of batch.data){
 const local=await db.from('evo_newsletter_subscribers').select('id').eq('id',row.subscriber_id).eq('email',row.email).eq('status','confirmed').not('confirmed_at','is',null).maybeSingle()
 if(local.error)throw new Error('consent lookup failed')
 if(!local.data){excluded.push(row.subscriber_id);continue}
 const contact=await api('/contacts/'+encodeURIComponent(row.email),'GET',undefined,true)
 if(contact&&(!providerContactEligible(contact))){excluded.push(row.subscriber_id);continue}
 if(!contact)await api('/contacts','POST',{email:row.email,updateEnabled:false})
 eligible.push(row.email);included.push(row.subscriber_id)
 }
 if(eligible.length){
 const added=await api('/contacts/lists/'+list+'/contacts/add','POST',{emails:eligible})
 if(!Array.isArray(added?.contacts?.success)||added.contacts.success.length!==eligible.length||added.contacts.failure?.length)throw new Error('list population incomplete')
 }
 for(const [state,ids] of [['eligible',included],['excluded',excluded]] as const){
 if(!ids.length)continue
 const updated=await db.from('evo_newsletter_campaign_recipients').update({state}).eq('campaign_id',id).in('subscriber_id',ids).eq('state','pending').select('subscriber_id')
 if(updated.error||updated.data?.length!==ids.length)throw new Error('batch record unavailable')
 }
 await release()
 return 'progress'
 }
 if(stage!=='finalize')throw new Error('invalid dispatch phase')
 const list=positiveId(c.provider_list_id)
 const rows=await db.from('evo_newsletter_campaign_recipients').select('subscriber_id,email,state').eq('campaign_id',id).order('subscriber_id').limit(501)
 if(rows.error||rows.data?.length!==c.snapshot_count||rows.data.some(x=>x.state==='pending'))throw new Error('incomplete audience')
 const eligible=rows.data.filter(x=>x.state==='eligible')
 if(!eligible.length)throw new Error('empty audience')
 if(eligible.length>marketingWindowLimit)throw new Error('campaign exceeds conservative launch cap')
 const expected=new Set(eligible.map(x=>x.email))
 stage='quota_check'
 if(await marketingUsage()+eligible.length>marketingWindowLimit){await release();return 'quota_wait'}
 stage='provider_list_validation'
 const seen=new Set<string>()
 for(let offset=0;offset<eligible.length;offset+=50){
 const check=await api('/contacts/lists/'+list+'/contacts?limit=50&offset='+offset)
 if(!Array.isArray(check?.contacts)||check.count!==eligible.length||check.contacts.length!==Math.min(50,eligible.length-offset))throw new Error('provider audience mismatch')
 for(const contact of check.contacts){
 if(!expected.has(contact.email)||seen.has(contact.email)||!providerContactEligible(contact))throw new Error('provider audience changed')
 seen.add(contact.email)
 }
 }
 if(seen.size!==eligible.length)throw new Error('provider audience incomplete')
 stage='create_campaign'
 const postal=process.env.NEWSLETTER_POSTAL_ADDRESS?.trim()
 if(!postal)throw new Error('postal address missing')
 const safePostal=postal.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')
 const html=renderNewsletter(c.title,design).replace('Preview only — unsubscribe link added by delivery integration.','Infinity Global Advisory · '+safePostal+'<br><a href="{{ unsubscribe }}" style="color:inherit">Unsubscribe</a>')
 if(!html.includes('href="{{ unsubscribe }}"')||/[{}]/.test(html.replace('{{ unsubscribe }}',''))||/[{}]/.test(c.subject)||/[{}]/.test(design.preheader))throw new Error('invalid template')
 const remote=positiveId((await api('/emailCampaigns','POST',{name:'EvoLeveX '+id,sender:{name:'EvoLeveX',email:process.env.NEWSLETTER_SENDER_EMAIL},subject:c.subject,htmlContent:html,previewText:design.preheader||undefined,recipients:{listIds:[list]}})).id)
 await patch({provider_id:String(remote),audience_count:eligible.length})
 stage='final_consent_check'
 for(let offset=0;offset<eligible.length;offset+=50){
 const part=eligible.slice(offset,offset+50)
 const local=await db.from('evo_newsletter_subscribers').select('id,email').in('id',part.map(x=>x.subscriber_id)).eq('status','confirmed').not('confirmed_at','is',null)
 if(local.error||local.data?.length!==part.length||local.data.some(x=>!part.some(y=>y.subscriber_id===x.id&&y.email===x.email)))throw new Error('consent changed')
 }
 await checkSuppression()
 if(!marketingEnabled())throw new Error('delivery disabled')
 stage='quota_final_check'
 if(await marketingUsage()+eligible.length>marketingWindowLimit)throw new Error('marketing window exhausted')
 stage='send_request'
 await api('/emailCampaigns/'+remote+'/sendNow','POST')
 stage='record_submission'
 await release({status:'submitted',submitted_at:new Date().toISOString(),dispatch_phase:'complete'})
 return 'submitted'
 }catch{
 await db.from('evo_newsletter_campaigns').update({status:'needs_review',review_reason:stage,worker_token:null,worker_started_at:null}).eq('id',id).eq('worker_token',worker).eq('status','dispatching')
 return 'review'
 }
}
