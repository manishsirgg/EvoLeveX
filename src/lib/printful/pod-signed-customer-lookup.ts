import 'server-only'
import {createHash,sign,verify,timingSafeEqual,type KeyObject} from 'node:crypto'
import type {PodInputLookup,PodInputSession,ResolvedPodInputs}
 from './pod-authoritative-input-resolver'
import {resolveAuthoritativePodInputs} from './pod-authoritative-input-resolver'

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const NONCE=/^[a-f0-9]{32,64}$/
const DIGEST=/^[a-f0-9]{64}$/
const MAX_AGE_MS=60_000
const AUDIENCE='evo-store-pod-address-lookup-reader-staging-v1'
export type PodCustomerLookupClaims=Readonly<{
 v:1;iss:'evo-store-authenticated-lookup-issuer';aud:typeof AUDIENCE
 issuerId:string;customerId:string;addressId:string
 nonce:string;lookupDigest:string;iat:number;exp:number
}>
export type SignedPodCustomerLookup=Readonly<{payload:string;signature:string}>

export function digestPodCustomerLookup(input:PodInputLookup):string{
 if(!input||!UUID.test(input.customerId)||!UUID.test(input.addressId)
  ||typeof input.currency!=='string'||!/^[A-Z]{3}$/.test(input.currency)
  ||!Array.isArray(input.items)||input.items.length<1||input.items.length>50)
  throw new Error('STORE_POD_LOOKUP_INTENT_INVALID')
 let total=0
 const seen=new Set<string>()
 const items=input.items.map(item=>{
  if(!item||!UUID.test(item.variantId)
   ||!Number.isSafeInteger(item.quantity)||item.quantity<1||item.quantity>10)
   throw new Error('STORE_POD_LOOKUP_INTENT_INVALID')
  const id=item.variantId.toLowerCase()
  if(seen.has(id))throw new Error('STORE_POD_LOOKUP_INTENT_DUPLICATE')
  seen.add(id)
  total+=item.quantity
  return {variantId:id,quantity:item.quantity}
 })
 if(total>50)throw new Error('STORE_POD_LOOKUP_INTENT_INVALID')
 items.sort((a,b)=>a.variantId.localeCompare(b.variantId))
 return createHash('sha256').update(JSON.stringify({
  version:1,customerId:input.customerId.toLowerCase(),
  addressId:input.addressId.toLowerCase(),currency:input.currency,items,
 })).digest('hex')
}
function validClaims(c:PodCustomerLookupClaims,now:number):boolean{
 return !!c&&Number.isSafeInteger(now)
  &&c.v===1&&c.iss==='evo-store-authenticated-lookup-issuer'
  &&c.aud===AUDIENCE
  &&UUID.test(c.issuerId)&&UUID.test(c.customerId)&&UUID.test(c.addressId)
  &&NONCE.test(c.nonce)&&DIGEST.test(c.lookupDigest)
  &&Number.isSafeInteger(c.iat)&&Number.isSafeInteger(c.exp)
  &&c.iat<=now&&c.exp>now&&c.exp>c.iat
  &&c.exp-c.iat<=MAX_AGE_MS
}

/** Only an issuer that has independently authenticated the customer may
 * sign. This helper cannot authenticate a browser session by itself.
 */
export function signPodCustomerLookup(
 claims:PodCustomerLookupClaims,input:PodInputLookup,
 privateKey:KeyObject,now=Date.now(),
):SignedPodCustomerLookup{
 const hash=digestPodCustomerLookup(input)
 if(privateKey.asymmetricKeyType!=='ed25519'
  ||!validClaims(claims,now)
  ||claims.customerId.toLowerCase()!==input.customerId.toLowerCase()
  ||claims.addressId.toLowerCase()!==input.addressId.toLowerCase()
  ||claims.lookupDigest!==hash)
  throw new Error('STORE_POD_LOOKUP_SIGNATURE_CLAIMS_INVALID')
 const payload=Buffer.from(JSON.stringify(claims)).toString('base64url')
 const signature=sign(null,Buffer.from(payload,'ascii'),privateKey).toString('base64url')
 return {payload,signature}
}

/** Validates an already authenticated issuer's proof, not actual address
 * ownership, address contents or nonce uniqueness. The resolver must still
 * enforce user_id=customer_id against the authoritative database.
 */
export function verifyPodCustomerLookup(
 proof:SignedPodCustomerLookup,input:PodInputLookup,
 expectedIssuerId:string,authenticatedCustomerId:string,
 expectedNonce:string,publicKey:KeyObject,now=Date.now(),
):PodCustomerLookupClaims{
 if(!proof||publicKey.asymmetricKeyType!=='ed25519'
  ||!UUID.test(expectedIssuerId)||!UUID.test(authenticatedCustomerId)
  ||!NONCE.test(expectedNonce)
  ||typeof proof.payload!=='string'||typeof proof.signature!=='string'
  ||proof.payload.length>4096||proof.signature.length>256
  ||!/^[A-Za-z0-9_-]+$/.test(proof.payload)
  ||!/^[A-Za-z0-9_-]+$/.test(proof.signature))
  throw new Error('STORE_POD_LOOKUP_PROOF_INVALID')
 const signature=Buffer.from(proof.signature,'base64url')
 if(signature.length!==64
  ||!verify(null,Buffer.from(proof.payload,'ascii'),publicKey,signature))
  throw new Error('STORE_POD_LOOKUP_SIGNATURE_INVALID')
 let claims:PodCustomerLookupClaims
 try{claims=JSON.parse(Buffer.from(proof.payload,'base64url').toString('utf8'))}
 catch{throw new Error('STORE_POD_LOOKUP_PROOF_INVALID')}
 if(!validClaims(claims,now)
  ||claims.issuerId.toLowerCase()!==expectedIssuerId.toLowerCase()
  ||claims.customerId.toLowerCase()!==authenticatedCustomerId.toLowerCase()
  ||claims.customerId.toLowerCase()!==input.customerId.toLowerCase()
  ||claims.addressId.toLowerCase()!==input.addressId.toLowerCase()
  ||claims.nonce!==expectedNonce)
  throw new Error('STORE_POD_LOOKUP_BINDING_INVALID')
 const expected=Buffer.from(digestPodCustomerLookup(input),'hex')
 const actual=Buffer.from(claims.lookupDigest,'hex')
 if(!timingSafeEqual(expected,actual))
  throw new Error('STORE_POD_LOOKUP_CART_MISMATCH')
 return claims
}

/** A staged verified entry point. Uses a separately authenticated reader SQL
 * login; does not provision SELECT grants or a customer-facing API route.
 */
export async function resolveSignedPodCustomerLookup(
 input:PodInputLookup,proof:SignedPodCustomerLookup,
 expectedIssuerId:string,authenticatedCustomerId:string,
 expectedNonce:string,publicKey:KeyObject,readerSession:PodInputSession,
 now=Date.now(),
):Promise<ResolvedPodInputs>{
 verifyPodCustomerLookup(proof,input,expectedIssuerId,authenticatedCustomerId,
  expectedNonce,publicKey,now)
 return resolveAuthoritativePodInputs(input,readerSession)
}
