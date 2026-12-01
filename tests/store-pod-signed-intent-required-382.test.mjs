import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

const migration=await readFile(
 new URL('../supabase/migrations/20261201140000_store_pod_quote_signed_intent_required.sql',import.meta.url),
 'utf8')
const unsigned=await readFile(
 new URL('../src/lib/printful/pod-restricted-quote-writer.ts',import.meta.url),
 'utf8')
const signed=await readFile(
 new URL('../src/lib/printful/pod-atomic-signed-quote-writer.ts',import.meta.url),
 'utf8')

test('POD quote creation cannot commit without one matching immutable consumption',()=>{
 for(const marker of [
  'create function private.assert_evo_store_pod_quote_consumption()',
  'from private.evo_store_pod_intent_consumptions c',
  'c.quote_id = new.id',
  'c.customer_id = new.customer_id',
  'c.idempotency_key = new.idempotency_key',
  'consumption_count <> 1',
  'STORE_POD_QUOTE_SIGNED_INTENT_REQUIRED',
  'create constraint trigger evo_store_pod_quote_signed_intent_required',
  'after insert on private.evo_store_pod_quote_snapshots',
  'deferrable initially deferred',
 ])assert.ok(migration.includes(marker),marker)
 assert.equal((migration.match(/\bas \$\$/g)??[]).length,1)
 assert.equal((migration.match(/^\$\$;/gm)??[]).length,1)
 assert.doesNotMatch(migration,/\bgrant\s+(?:all|insert|update|delete|execute)\b/i)
 assert.doesNotMatch(migration,/create policy|payment_ready\s*=\s*true|fulfillment_ready\s*=\s*true/i)
})

test('legacy unsigned writer is fail-closed and the signed writer consumes before COMMIT',()=>{
 assert.match(unsigned,/throw new Error\('STORE_POD_UNSIGNED_QUOTE_WRITER_DISABLED'\)/)
 assert.doesNotMatch(unsigned,/INSERT INTO|BEGIN ISOLATION|COMMIT/i)
 assert.ok(signed.indexOf('INSERT INTO private.evo_store_pod_intent_consumptions')<
  signed.indexOf("await session.query('SET CONSTRAINTS ALL IMMEDIATE')"))
 assert.ok(signed.indexOf("await session.query('SET CONSTRAINTS ALL IMMEDIATE')")<
  signed.indexOf("await session.query('COMMIT')"))
})
