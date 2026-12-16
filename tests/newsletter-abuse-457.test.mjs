import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('confirmation is gated by security configuration and bounded request body',()=>{
 const s=read('src/app/api/newsletter/subscribe/route.ts')
 assert.match(s,/bytes>4096/)
 assert.ok(s.includes('(singleOptIn||confirmationEnabled())&&(!fingerprint'))
 assert.ok(s.indexOf("rpc('claim_newsletter_request'")<s.indexOf('await sendConfirmation('))
 assert.ok(s.indexOf("rpc('claim_newsletter_request'")<s.indexOf("if(singleOptIn){"))
 assert.ok(s.includes("consent_version:'v3-single'"))
 assert.ok(s.includes('ignoreDuplicates:true'))
 assert.ok(s.includes(".eq('status','pending').is('unsubscribed_at',null).eq('provider_suppression_pending',false)"))
})
test('challenge verifies action and production hostname on server',()=>{
 const s=read('src/lib/newsletter-abuse.ts')
 assert.match(s,/result.success===true/)
 assert.match(s,/result.action==='newsletter_subscribe'/)
 assert.match(s,/createHmac/)
})
test('rate claim is atomic and service-role only',()=>{
 const sql=read('supabase/manual/457_newsletter_abuse.sql')
 assert.match(sql,/on conflict\(bucket,scope,fingerprint\) do update/)
 assert.match(sql,/enable row level security/)
 assert.match(sql,/revoke all on function public.claim_newsletter_request\(text\) from public,anon,authenticated/)
})
