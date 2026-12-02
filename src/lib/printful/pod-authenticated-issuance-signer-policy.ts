import {authenticatePodLookupCustomer,type PodCustomerAuth}
 from './pod-customer-session-verifier.ts'
import {digestPodCustomerLookup} from './pod-signed-customer-lookup.ts'
import type {PodInputLookup} from './pod-authoritative-input-resolver'
import {canonicalPodIssuanceMessage,signPodIssuanceTuple,
 type PodIssuanceTuple,type PodIssuanceAuthorization}
 from './pod-issuance-authorization.ts'

const MAX_ISSUE_AGE_SECONDS=20
const MAX_FUTURE_SKEW_SECONDS=5

export type PodSignerRequest=Readonly<{
 lookup:PodInputLookup
 customerAccessToken:string
 tuple:Readonly<Omit<PodIssuanceTuple,'keyId'>>
}>
export type PodSignerDependencies=Readonly<{
 auth:PodCustomerAuth
 keyId:string
 secret:Buffer
 nowMs:()=>number
}>

/** Core of an INDEPENDENT signing authority.
 *
 * Both Supabase auth.getUser(token) and the lookup digest are revalidated
 * here; neither the issuer's "verified" type nor an asserted customer UUID
 * is sufficient. The SQL issuer must never possess deps.secret.
 *
 * This is a testable signing policy, NOT an internal transport or secure
 * deployment boundary. An isolated signer must independently authenticate
 * its caller, acquire bearer token via protected transport, load key material
 * from its own secret store and enforce abuse/rate controls.
 */
export async function authorizePodIssuanceWithFreshCustomerAuth(
 request:PodSignerRequest,deps:PodSignerDependencies,
):Promise<PodIssuanceAuthorization>{
 if(!request||!deps||typeof deps.nowMs!=='function'
  ||typeof request.customerAccessToken!=='string'
  ||!Buffer.isBuffer(deps.secret)||deps.secret.length!==32)
  throw new Error('STORE_POD_SIGNER_DENIED')

 // Validate full tuple, including key ID, even before remote Auth.
 const tuple={...request.tuple,keyId:deps.keyId}
 try{canonicalPodIssuanceMessage(tuple)}
 catch{throw new Error('STORE_POD_SIGNER_DENIED')}
 const nowMs=deps.nowMs()
 if(!Number.isSafeInteger(nowMs))
  throw new Error('STORE_POD_SIGNER_DENIED')
 const nowSeconds=Math.floor(nowMs/1000)
 if(tuple.issuedAt<nowSeconds-MAX_ISSUE_AGE_SECONDS
  ||tuple.issuedAt>nowSeconds+MAX_FUTURE_SKEW_SECONDS)
  throw new Error('STORE_POD_SIGNER_DENIED')

 let digest:string
 try{digest=digestPodCustomerLookup(request.lookup)}
 catch{throw new Error('STORE_POD_SIGNER_DENIED')}
 if(tuple.lookupDigest!==digest
  ||tuple.customerId.toLowerCase()!==request.lookup.customerId.toLowerCase()
  ||tuple.addressId.toLowerCase()!==request.lookup.addressId.toLowerCase())
  throw new Error('STORE_POD_SIGNER_DENIED')

 // This must perform a REMOTE Supabase getUser, not a local JWT decode.
 let verified
 try{
  verified=await authenticatePodLookupCustomer(
   request.customerAccessToken,request.lookup,deps.auth)
 }catch{throw new Error('STORE_POD_SIGNER_DENIED')}
 if(verified.customerId.toLowerCase()!==tuple.customerId.toLowerCase())
  throw new Error('STORE_POD_SIGNER_DENIED')

 return Object.freeze({
  keyId:deps.keyId,
  signature:signPodIssuanceTuple(tuple,deps.secret),
 })
}
