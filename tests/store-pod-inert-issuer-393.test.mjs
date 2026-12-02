import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const sql=await readFile(
 new URL('../supabase/migrations/20261202100000_store_pod_signed_issuance_foundation.sql',import.meta.url),'utf8',
)
test('production signed POD issuer foundation stays inert and restricted',()=>{
 for(const marker of [
  'create table private.evo_store_pod_issuer_signing_keys',
  'enabled boolean not null default false',
  'create table private.evo_store_pod_issuer_authorization_nonces',
  'nonce text primary key',
  'create function private.issue_evo_store_pod_address_authorized(',
  "session_user::text <> 'evo_store_pod_lookup_issuer'",
  'v_key is null',
  'extensions.hmac(',
  'p_customer_id::text',
  'p_lookup_digest',
  'p_token_digest',
  'p_nonce',
  'p_issued_at',
  'a.user_id=p_customer_id',
  "statement_timestamp()+interval '45 seconds'",
  "set search_path = ''",
  'security definer',
  'revoke all on function private.issue_evo_store_pod_address_authorized(',
 ])assert.ok(sql.includes(marker),marker)
 assert.equal(/^\s*grant\s+/im.test(sql),false)
 assert.equal(/^\s*insert\s+into\s+private\.evo_store_pod_issuer_signing_keys/im.test(sql),false)
 assert.equal(/^\s*create\s+role/im.test(sql),false)
 assert.equal(/^\s*create\s+policy/im.test(sql),false)
})
test('production signed POD issuer foundation does not activate checkout or provide client credentials',()=>{
 assert.doesNotMatch(sql,/NEXT_PUBLIC_|service_role\s+to|razorpay|printful.*fulfill|create\s+extension/i)
 assert.ok(sql.includes('begin;'))
 assert.ok(sql.endsWith('commit;\n'))
})
