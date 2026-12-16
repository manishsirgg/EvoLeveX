import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('marketing requires explicit launch authorization',()=>{
 assert.match(read('src/lib/newsletter-launch.ts'),/NEWSLETTER_LAUNCH_VERIFIED==='true'/)
 assert.match(read('src/lib/newsletter-marketing.ts'),/launchAuthorized\(\)&&process.env.NEWSLETTER_MARKETING_ENABLED/)
})
test('stale worker quarantine does not retry delivery',()=>{
 const sql=read('supabase/manual/460_newsletter_operations.sql')
 assert.match(sql,/status='needs_review'/)
 assert.match(sql,/interval '15 minutes'/)
 assert.match(sql,/enable row level security/)
 const route=read('src/app/api/cron/newsletter/route.ts')
 assert.ok(route.indexOf("rpc('quarantine_stale_newsletter_workers'")<route.indexOf('await dispatchCampaign('))
 assert.match(route,/review_required/)
 assert.match(route,/invocation_id/)
})
