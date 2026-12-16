import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parseProviderEvent} from '../src/lib/newsletter-events.ts'
const payload={event:'hard_bounce',email:' Reader@Example.com ',camp_id:12,ts_event:1760000000}
test('marketing event normalization',()=>{assert.deepEqual(parseProviderEvent(payload),{event:'hard_bounce',email:'reader@example.com',campaign:'12',at:new Date(1760000000000).toISOString()});assert.equal(parseProviderEvent({...payload,event:'unknown'}),null);assert.equal(parseProviderEvent({...payload,camp_id:undefined}),null)})
test('event receipt and suppression are atomic and protected',()=>{const sql=readFileSync(new URL('../supabase/manual/458_newsletter_webhooks.sql',import.meta.url),'utf8');assert.match(sql,/on conflict\(event_key\) do nothing/);assert.match(sql,/p_event in \('unsubscribe','hard_bounce','spam'\)/);assert.match(sql,/provider_suppression_pending=true/);assert.match(sql,/enable row level security/)})

test('provider event aliases normalize to existing suppression types',()=>{assert.equal(parseProviderEvent({...payload,event:'hardBounce'}).event,'hard_bounce');assert.equal(parseProviderEvent({...payload,event:'softBounce'}).event,'soft_bounce');assert.equal(parseProviderEvent({...payload,event:'unsubscribed'}).event,'unsubscribe')})
