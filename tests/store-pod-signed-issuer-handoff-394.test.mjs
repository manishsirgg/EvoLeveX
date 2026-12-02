import test from 'node:test'
import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {canonicalPodIssuanceMessage,signPodIssuanceTuple,
 validPodIssuanceAuthorization} from '../src/lib/printful/pod-issuance-authorization.ts'
const tuple={
 keyId:'test-v1',customerId:'a1000000-0000-4000-8000-000000000001',
 addressId:'a1000000-0000-4000-8000-000000000002',
 lookupDigest:'c'.repeat(64),tokenDigest:'d'.repeat(64),
 nonce:'e'.repeat(32),issuedAt:1796200000,
}
const secret=Buffer.alloc(32,0xab)

test('canonical issuance message matches SQL HMAC domain and byte-for-byte fields',()=>{
 const expected=['EVO-POD-ADDRESS-ISSUE-v1','test-v1',tuple.customerId,
  tuple.addressId,tuple.lookupDigest,tuple.tokenDigest,tuple.nonce,
  String(tuple.issuedAt)].join('|')
 assert.equal(canonicalPodIssuanceMessage(tuple),expected)
 const signature=signPodIssuanceTuple(tuple,secret)
 assert.deepEqual(signature,createHmac('sha256',secret).update(expected,'utf8').digest())
 assert.equal(validPodIssuanceAuthorization({keyId:tuple.keyId,signature}),true)
})
test('invalid tuple, signing key, and malformed authorization fail closed',()=>{
 for(const patch of [
  {keyId:'TEST'}, {customerId:'bad'}, {addressId:'bad'},
  {lookupDigest:'x'.repeat(64)}, {tokenDigest:'ab'},
  {nonce:'f'.repeat(48)}, {issuedAt:1.5},
 ])assert.throws(()=>canonicalPodIssuanceMessage({...tuple,...patch}),/TUPLE_INVALID/)
 assert.throws(()=>signPodIssuanceTuple(tuple,Buffer.alloc(10)),/KEY_INVALID/)
 assert.equal(validPodIssuanceAuthorization({keyId:tuple.keyId,signature:Buffer.alloc(16)}),false)
 assert.equal(validPodIssuanceAuthorization({keyId:'BAD',signature:Buffer.alloc(32)}),false)
})
test('issuer requires independent authorization and does not directly insert capabilities',async()=>{
 const issuer=await readFile(new URL('../src/lib/printful/pod-trusted-capability-issuer.ts',import.meta.url),'utf8')
 const wrapper=await readFile(new URL('../src/lib/printful/pod-authenticated-capability-issuer.ts',import.meta.url),'utf8')
 for(const fragment of [
  'independentSigner(issuance)',
  'validPodIssuanceAuthorization(authorization)',
  'canonicalPodIssuanceMessage({...issuance,keyId:authorization.keyId})',
  'private.issue_evo_store_pod_address_authorized(',
  'tokenDigest:tokenDigest.toString',
  'nonce,issuedAt:Math.floor(nowMs/1000)',
 ])assert.ok(issuer.includes(fragment),fragment)
 assert.equal(issuer.includes('INSERT INTO private.evo_store_pod_address_lookup_capabilities'),false)
 assert.ok(issuer.indexOf('independentSigner(issuance)')<
  issuer.indexOf('private.issue_evo_store_pod_address_authorized('))
 assert.ok(wrapper.indexOf('await authenticatePodLookupCustomer(')<
  wrapper.indexOf('return issueSignedPodAddressCapability('))
 assert.ok(wrapper.includes('issuerSession,independentSigner,nowMs)'))
})
