import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8')

test('legacy unsigned POD quote adapter is permanently disabled',async()=>{
 const code=await read('src/lib/printful/pod-restricted-quote-writer.ts')
 assert.ok(code.includes('STORE_POD_UNSIGNED_QUOTE_WRITER_DISABLED'))
 assert.ok(code.includes('throw new Error('))
 assert.doesNotMatch(code,/INSERT INTO|COMMIT|BEGIN ISOLATION|createClient\\(|createAdminClient\\(/i)
})
test('trusted POD quote evidence requires strict identity, money, timestamps and line consistency',async()=>{
 const code=await read('src/lib/printful/pod-restricted-quote-contract.ts')
 for(const value of [
  "validateTrustedPodQuoteEvidence(",
  "typeof evidence.destinationDigest!=='string'",
  "observed>nowMs||nowMs-observed>120000",
  "expiry<=nowMs||expiry>nowMs+15*60*1000",
  "evidence.lines.length<1||evidence.lines.length>50",
  "line.quantity<1||line.quantity>10",
  "seen.has(id)",
  "totalQty>50",
  "sum!==subtotal",
  "BigInt(line.quantity)",
 ])assert.ok(code.includes(value),value)
 assert.doesNotMatch(code,/fetch\(|\.rpc\(|\.insert\(|\.update\(|\.delete\(|process\.env/i)
})
