import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const code=await readFile(new URL('../src/lib/printful/pod-atomic-signed-quote-writer.ts',import.meta.url),'utf8')

test('POD quote and signed nonce are inserted together by a restricted transaction',()=>{
 for(const s of [
  "import 'server-only'",
  'validateTrustedPodQuoteEvidence(evidence,nowMs)',
  'verifyPodQuoteIntent(signed,evidence,expectedWorkerId,',
  "BEGIN ISOLATION LEVEL SERIALIZABLE",
  "SELECT current_user AS principal, session_user AS login",
  'identity.rows[0].principal!==ROLE',
  'identity.rows[0].login!==ROLE',
  'INSERT INTO private.evo_store_pod_quote_snapshots',
  'INSERT INTO private.evo_store_pod_quote_lines',
  'INSERT INTO private.evo_store_pod_intent_consumptions',
  'claims.quoteDigest,proofDigest',
  "SET CONSTRAINTS ALL IMMEDIATE",
  "await session.query('COMMIT')",
  "await session.query('ROLLBACK')",
 ])assert.ok(code.includes(s),s)
 assert.ok(code.indexOf('verifyPodQuoteIntent(')<code.indexOf('BEGIN ISOLATION LEVEL SERIALIZABLE'))
 assert.ok(code.indexOf('identity.rows[0].login!==ROLE')<code.indexOf('INSERT INTO private.evo_store_pod_quote_snapshots'))
 assert.ok(code.indexOf('INSERT INTO private.evo_store_pod_quote_snapshots')<code.indexOf('INSERT INTO private.evo_store_pod_quote_lines'))
 assert.ok(code.indexOf('INSERT INTO private.evo_store_pod_quote_lines')<code.indexOf('INSERT INTO private.evo_store_pod_intent_consumptions'))
 assert.ok(code.indexOf('INSERT INTO private.evo_store_pod_intent_consumptions')<code.indexOf("await session.query('COMMIT')"))
})

test('atomic adapter exposes no customer path or payment/fulfilment authority',()=>{
 assert.doesNotMatch(code,/createClient\(|createAdminClient\(|new Client\(|process\.env|fetch\(|\.rpc\(|\/orders\b|razorpay/i)
 assert.doesNotMatch(code,/\bgrant\s+(?:all|insert|update|delete|execute)\b/i)
 assert.doesNotMatch(code,/\b\d+n\b/)
 assert.match(code,/Never automatically retry an uncertain outcome/)
})
