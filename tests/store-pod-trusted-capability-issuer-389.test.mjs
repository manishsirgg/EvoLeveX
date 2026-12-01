import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const source=await readFile(new URL('../src/lib/printful/pod-trusted-capability-issuer.ts',import.meta.url),'utf8')

test('issuer authenticates dedicated PostgreSQL login and independently bound customer before inserting',()=>{
 for(const marker of [
  "import 'server-only'",
  "const ROLE='evo_store_pod_lookup_issuer'",
  "verified.authenticatedCustomerId.toLowerCase()!==input.customerId.toLowerCase()",
  "digestPodCustomerLookup(input)",
  "SELECT current_user AS principal, session_user AS login",
  "principal.rows[0].principal!==ROLE",
  "principal.rows[0].login!==ROLE",
  "privateKey.asymmetricKeyType!=='ed25519'",
  "signPodCustomerLookup(claims,input,privateKey,nowMs)",
  "INSERT INTO private.evo_store_pod_address_lookup_capabilities",
  "FROM public.addresses a",
  "WHERE a.id=$2::uuid AND a.user_id=$1::uuid",
  "RETURNING id",
  "STORE_POD_CAPABILITY_ADDRESS_UNAVAILABLE",
 ])assert.ok(source.includes(marker),marker)
 assert.ok(source.indexOf("digestPodCustomerLookup(input)")<
  source.indexOf("const principal=await issuerSession.query("))
 assert.ok(source.indexOf("principal.rows[0].login!==ROLE")<
  source.indexOf("INSERT INTO private.evo_store_pod_address_lookup_capabilities"))
})
test('only CSPRNG bearer token digest is stored, with short DB-controlled expiry',()=>{
 for(const marker of [
  "randomBytes(32).toString('hex')",
  "randomBytes(24).toString('hex')",
  "createHash('sha256').update(token,'ascii').digest()",
  "nonce,lookupDigest,iat:nowMs,exp:nowMs+40_000",
  "statement_timestamp()+interval '45 seconds'",
  "[verified.authenticatedCustomerId,input.addressId,",
  "lookupDigest,tokenDigest]",
  "return {token,proof,nonce,lookupDigest}",
 ])assert.ok(source.includes(marker),marker)
 assert.equal(source.includes("SELECT * FROM public.addresses"),false)
 assert.doesNotMatch(source,/createClient|process\.env|GRANT |CREATE ROLE|SET ROLE|\/orders\b|razorpay|fetch\(/i)
})
