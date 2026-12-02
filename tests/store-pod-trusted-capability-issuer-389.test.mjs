import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const source=await readFile(new URL('../src/lib/printful/pod-trusted-capability-issuer.ts',import.meta.url),'utf8')

test('issuer authenticates dedicated PostgreSQL login and independently bound customer before private signed issuance',()=>{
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
  "private.issue_evo_store_pod_address_authorized(",
  "independentSigner(issuance)",
  "validPodIssuanceAuthorization(authorization)",
  "STORE_POD_CAPABILITY_ADDRESS_UNAVAILABLE",
 ])assert.ok(source.includes(marker),marker)
 assert.ok(source.indexOf("digestPodCustomerLookup(input)")<
  source.indexOf("const principal=await issuerSession.query("))
 assert.ok(source.indexOf("principal.rows[0].login!==ROLE")<
  source.indexOf("private.issue_evo_store_pod_address_authorized("))
})
test('only CSPRNG bearer token digest is stored, with short DB-controlled expiry',()=>{
 for(const marker of [
  "randomBytes(32).toString('hex')",
  "randomBytes(16).toString('hex')",
  "createHash('sha256').update(token,'ascii').digest()",
  "nonce,lookupDigest,iat:nowMs,exp:nowMs+40_000",
  "canonicalPodIssuanceMessage({...issuance,keyId:authorization.keyId})",
  "[authorization.keyId,issuance.customerId,issuance.addressId,",
  "lookupDigest,tokenDigest,nonce,issuance.issuedAt,",
  "return {token,proof,nonce,lookupDigest}",
 ])assert.ok(source.includes(marker),marker)
 assert.equal(source.includes("SELECT * FROM public.addresses"),false)
 assert.equal(source.includes('INSERT INTO private.evo_store_pod_address_lookup_capabilities'),false)
 assert.doesNotMatch(source,/createClient|process\.env|GRANT |CREATE ROLE|SET ROLE|\/orders\b|razorpay|fetch\(/i)
})
