import test from 'node:test'
import assert from 'node:assert/strict'
import {generateKeyPairSync} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {digestPodCustomerLookup,signPodCustomerLookup,verifyPodCustomerLookup} from '../src/lib/printful/pod-signed-customer-lookup.ts'
const {privateKey,publicKey}=generateKeyPairSync('ed25519')
const now=Date.parse('2026-12-01T12:00:00.000Z')
const customerId='a1000000-0000-4000-8000-000000000001'
const addressId='a1000000-0000-4000-8000-000000000002'
const issuerId='a1000000-0000-4000-8000-000000000003'
const nonce='abcdef0123456789abcdef0123456789'
const input={customerId,addressId,currency:'USD',
 items:[{variantId:'a1000000-0000-4000-8000-000000000004',quantity:2}]}
const claims={v:1,iss:'evo-store-authenticated-lookup-issuer',
 aud:'evo-store-pod-address-lookup-reader-staging-v1',
 issuerId,customerId,addressId,nonce,
 lookupDigest:digestPodCustomerLookup(input),iat:now,exp:now+60_000}
const sign=()=>signPodCustomerLookup(claims,input,privateKey,now)
const verify=(proof,lookup=input,customer=customerId,expectedNonce=nonce,time=now,key=publicKey)=>
 verifyPodCustomerLookup(proof,lookup,issuerId,customer,expectedNonce,key,time)

test('signed lookup binds authenticated customer, exact address, cart and nonce',()=>{
 assert.deepEqual(verify(sign()),claims)
})
test('cart changes or destination changes reject before any DB lookup',async()=>{
 const proof=sign()
 for(const changed of [
  {...input,addressId:'a1000000-0000-4000-8000-000000000099'},
  {...input,customerId:'a1000000-0000-4000-8000-000000000098'},
  {...input,currency:'INR'},
  {...input,items:[{...input.items[0],quantity:3}]},
  {...input,items:[{...input.items[0],variantId:'a1000000-0000-4000-8000-000000000097'}]},
 ])assert.throws(()=>verify(proof,changed),/STORE_POD_LOOKUP_/)

})
test('wrong user, wrong issuer, nonce, signature, expiration and wrong public key reject',()=>{
 const proof=sign()
 assert.throws(()=>verify(proof,input,addressId),/BINDING_INVALID/)
 assert.throws(()=>verify(proof,input,customerId,'f'.repeat(32)),/BINDING_INVALID/)
 assert.throws(()=>verify(proof,input,customerId,nonce,now+60_000),/BINDING_INVALID/)
 const other=generateKeyPairSync('ed25519')
 assert.throws(()=>verify(proof,input,customerId,nonce,now,other.publicKey),/SIGNATURE_INVALID/)
 assert.throws(()=>verifyPodCustomerLookup(proof,input,addressId,customerId,nonce,publicKey,now),/BINDING_INVALID/)
 assert.throws(()=>signPodCustomerLookup({...claims,lookupDigest:'0'.repeat(64)},input,privateKey,now),/CLAIMS_INVALID/)
})
test('canonical item ordering is stable and duplicated variant IDs fail closed',()=>{
 const second={variantId:'a1000000-0000-4000-8000-000000000005',quantity:1}
 const first={...input,items:[second,...input.items]}
 assert.equal(digestPodCustomerLookup(first),
  digestPodCustomerLookup({...first,items:[...first.items].reverse()}))
 assert.throws(()=>digestPodCustomerLookup({...input,items:[input.items[0],input.items[0]]}),/DUPLICATE/)
})

test('server-only gate checks signed proof before any reader SQL lookup',async()=>{
 const source=await readFile(new URL('../src/lib/printful/pod-signed-customer-lookup-gate.ts',import.meta.url),'utf8')
 assert.ok(source.includes("import 'server-only'"))
 assert.ok(source.includes('verifyPodCustomerLookup(proof,input,expectedIssuerId,authenticatedCustomerId'))
 assert.ok(source.includes('return resolveAuthoritativePodInputs(input,readerSession,{'))
 assert.ok(source.includes('token:capabilityToken,lookupDigest:claims.lookupDigest'))
 assert.ok(source.indexOf('verifyPodCustomerLookup(proof,input')<source.indexOf('return resolveAuthoritativePodInputs('))
 assert.equal(source.includes('INSERT INTO'),false)
})
