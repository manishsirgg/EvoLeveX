import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const sql=await readFile(new URL('../supabase/migrations/20261201170000_store_pod_address_lookup_capability.sql',import.meta.url),'utf8')
test('private POD address capability has a 60-second one-time bearer token with no grants',()=>{
 for(const marker of [
  'create table private.evo_store_pod_address_lookup_capabilities',
  'token_digest bytea not null unique',
  "octet_length(token_digest) = 32",
  "expires_at <= issued_at + interval '60 seconds'",
  'alter table private.evo_store_pod_address_lookup_capabilities enable row level security',
  'revoke all on private.evo_store_pod_address_lookup_capabilities',
  'create function private.redeem_evo_store_pod_address_lookup(',
  "session_user::text <> 'evo_store_pod_quote_reader'",
  'c.customer_id = p_customer_id',
  'c.address_id = p_address_id',
  'c.lookup_digest = p_lookup_digest',
  'a.user_id = c.customer_id',
  'c.consumed_at is null',
  'c.expires_at > statement_timestamp()',
  'set consumed_at = statement_timestamp()',
  'returning a.country,a.state,a.postal_code,a.city',
  'revoke all on function private.redeem_evo_store_pod_address_lookup(',
 ])assert.ok(sql.includes(marker),marker)
 assert.doesNotMatch(sql,/^\s*grant\s+/im)
 assert.doesNotMatch(sql,/create policy|create role|NEXT_PUBLIC_|razorpay|\/orders\b/i)
 assert.equal((sql.match(/^\$\$;/gm)??[]).length,1)
})
