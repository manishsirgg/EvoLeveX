import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('audience snapshot is bounded and service-only',()=>{const s=read('supabase/manual/459_newsletter_dispatch_queue.sql');assert.match(s,/limit 501/);assert.match(s,/n>500/);assert.match(s,/status='confirmed'/);assert.match(s,/enable row level security/)})
test('dispatch uses worker ownership and final checks',()=>{const s=read('src/lib/newsletter-marketing.ts');assert.match(s,/batchSize=10/);assert.match(s,/is\('worker_token',null\)/);assert.ok(s.indexOf("stage='final_consent_check'")<s.indexOf('/sendNow'));assert.match(s,/seen.size!==eligible.length/);assert.match(s,/status:'needs_review'/)})

test('optional unsubscribe field and rolling marketing budget',()=>{const s=read('src/lib/newsletter-marketing.ts');assert.match(s,/contact.listUnsubscribed===undefined/);assert.match(s,/marketingWindowLimit=250/);assert.match(s,/submitted_at/);assert.match(s,/quota_wait/);assert.ok(s.indexOf("stage='quota_final_check'")<s.indexOf('/sendNow'));assert.match(read('supabase/manual/453_newsletter_dispatch.sql'),/evo_newsletter_single_dispatch_idx/)})
