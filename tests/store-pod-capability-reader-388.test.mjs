import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8')

test('restricted reader must redeem exactly one customer address capability',async()=>{
 const source=await read('src/lib/printful/pod-authoritative-input-resolver.ts')
 for(const marker of [
  "const ROLE='evo_store_pod_quote_reader'",
  "const CAPABILITY_TOKEN=/^[a-f0-9]{64}$/",
  "const LOOKUP_DIGEST=/^[a-f0-9]{64}$/",
  "STORE_POD_ADDRESS_CAPABILITY_INVALID",
  "role.rows[0].principal!==ROLE||role.rows[0].login!==ROLE",
  "FROM private.redeem_evo_store_pod_address_lookup(",
  "[capability.token,input.customerId,input.addressId,capability.lookupDigest]",
  "address.rows.length!==1",
  "STORE_POD_ADDRESS_UNAVAILABLE",
 ])assert.ok(source.includes(marker),marker)
 assert.ok(source.indexOf("CAPABILITY_TOKEN.test(capability.token)")<
  source.indexOf("SELECT current_user AS principal, session_user AS login"))
 assert.ok(source.indexOf("role.rows[0].principal!==ROLE")<
  source.indexOf("FROM private.redeem_evo_store_pod_address_lookup("))
 assert.ok(source.indexOf("FROM private.redeem_evo_store_pod_address_lookup(")<
  source.indexOf("FROM public.evo_store_variants v"))
 assert.equal(source.includes('FROM public.addresses'),false)
 assert.doesNotMatch(source,/INSERT INTO|UPDATE public|DELETE FROM|GRANT EXECUTE|CREATE ROLE|razorpay/i)
})
test('signed proof binds lookup digest to redemption without accepting caller digest',async()=>{
 const gate=await read('src/lib/printful/pod-signed-customer-lookup-gate.ts')
 for(const marker of [
  "import 'server-only'",
  "verifyPodCustomerLookup(proof,input,expectedIssuerId,authenticatedCustomerId",
  "return resolveAuthoritativePodInputs(input,readerSession,{",
  "token:capabilityToken,lookupDigest:claims.lookupDigest",
 ])assert.ok(gate.includes(marker),marker)
 assert.ok(gate.indexOf('verifyPodCustomerLookup(')<
  gate.indexOf('return resolveAuthoritativePodInputs('))
 assert.equal(gate.includes('FROM public.addresses'),false)
 assert.doesNotMatch(gate,/createClient|INSERT INTO|UPDATE public|GRANT |process\.env/i)
})
