import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const source=readFileSync(new URL('../src/lib/newsletter-campaign-plan.ts',import.meta.url),'utf8')
test('campaign planning requires ready edition and confirmed audience boundary',()=>{
 assert.match(source,/row.status!=='ready'/)
 const sql=readFileSync(new URL('../supabase/manual/452_newsletter_campaigns.sql',import.meta.url),'utf8')
 assert.match(sql,/check\(audience='confirmed'\)/)
 assert.match(sql,/unique index evo_newsletter_campaigns_active_edition_idx/)
})
test('bulk sending is not enabled by planning action',()=>{
 const actions=readFileSync(new URL('../src/app/admin/newsletter/campaigns/actions.ts',import.meta.url),'utf8')
 const plan=actions.slice(actions.indexOf('export async function planCampaign'),actions.indexOf('export async function cancelCampaign'))
 assert.doesNotMatch(plan,/fetch\(/)
 assert.match(actions,/NEWSLETTER_TEST_SEND_ENABLED/)
})
