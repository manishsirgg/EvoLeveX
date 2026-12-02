import 'server-only'
import {createHash,randomBytes,type KeyObject} from 'node:crypto'
import {
 digestPodCustomerLookup,signPodCustomerLookup,
 type PodCustomerLookupClaims,type SignedPodCustomerLookup,
} from './pod-signed-customer-lookup'
import type {PodInputLookup} from './pod-authoritative-input-resolver'
import {canonicalPodIssuanceMessage,validPodIssuanceAuthorization,
 type PodIndependentIssuanceSigner} from './pod-issuance-authorization'

const ROLE='evo_store_pod_lookup_issuer'
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

type QueryResult=Readonly<{rows:readonly Record<string,unknown>[]}>
export type PodCapabilityIssuerSession=Readonly<{
 query:(sql:string,params?:readonly unknown[])=>Promise<QueryResult>
}>

/** Authentication context must originate from a separately validated server
 * session, not browser JSON. This adapter cannot validate Supabase Auth by
 * itself. No production principal, credentials or API route is provided.
 */
export type VerifiedPodCustomerContext=Readonly<{
 authenticatedCustomerId:string
 issuerId:string
}>

/** Returned only to the isolated internal reader handoff. Never serialize to
 * the browser, logs, analytics, HTTP, or a provider webhook.
 */
export type IssuedPodAddressCapability=Readonly<{
 token:string
 proof:SignedPodCustomerLookup
 nonce:string
 lookupDigest:string
}>

/**
 * Stage-only issuer, inert without a separately authenticated dedicated SQL
 * login and reviewed least-privilege ownership/RLS access. Do not invoke from
 * a customer-facing handler before an independent session verifier exists.
 *
 * DB INSERT SELECT enforces address.user_id = authenticated customer at the
 * moment of issuance. A second owner check happens during redemption.
 */
export async function issueSignedPodAddressCapability(
 input:PodInputLookup,
 verified:VerifiedPodCustomerContext,
 privateKey:KeyObject,
 issuerSession:PodCapabilityIssuerSession,
 independentSigner:PodIndependentIssuanceSigner,
 nowMs=Date.now(),
):Promise<IssuedPodAddressCapability>{
 if(!verified||typeof verified.authenticatedCustomerId!=='string'
  ||!UUID.test(verified.authenticatedCustomerId)
  ||typeof verified.issuerId!=='string'||!UUID.test(verified.issuerId)
  ||!input||typeof input.customerId!=='string'
  ||verified.authenticatedCustomerId.toLowerCase()!==input.customerId.toLowerCase()
  ||!Number.isSafeInteger(nowMs)
  ||privateKey.asymmetricKeyType!=='ed25519'
  ||typeof independentSigner!=='function')
  throw new Error('STORE_POD_CAPABILITY_AUTHORIZATION_DENIED')

 // Validate canonical cart before generating and using any secret.
 const lookupDigest=digestPodCustomerLookup(input)
 const principal=await issuerSession.query(
  'SELECT current_user AS principal, session_user AS login',
 )
 if(principal.rows.length!==1||principal.rows[0].principal!==ROLE
  ||principal.rows[0].login!==ROLE)
  throw new Error('STORE_POD_CAPABILITY_ISSUER_PRINCIPAL_DENIED')

 // Fresh independent CSPRNG values. Only digest of bearer token is stored.
 const token=randomBytes(32).toString('hex')
 const nonce=randomBytes(16).toString('hex')
 const claims:PodCustomerLookupClaims={
  v:1,iss:'evo-store-authenticated-lookup-issuer',
  aud:'evo-store-pod-address-lookup-reader-staging-v1',
  issuerId:verified.issuerId,
  customerId:verified.authenticatedCustomerId,
  addressId:input.addressId,
  nonce,lookupDigest,iat:nowMs,exp:nowMs+40_000,
 }
 const proof=signPodCustomerLookup(claims,input,privateKey,nowMs)
 const tokenDigest=createHash('sha256').update(token,'ascii').digest()

 // The isolated signer, not the restricted database issuer, holds the HMAC
 // secret. It must revalidate the live Supabase user and exact tuple before
 // authorizing; type-level injection alone is NOT such verification.
 const issuance={
  customerId:verified.authenticatedCustomerId.toLowerCase(),
  addressId:input.addressId.toLowerCase(),
  lookupDigest,tokenDigest:tokenDigest.toString('hex'),
  nonce,issuedAt:Math.floor(nowMs/1000),
 }
 let authorization
 try{authorization=await independentSigner(issuance)}
 catch{throw new Error('STORE_POD_ISSUANCE_SIGNER_UNAVAILABLE')}
 if(!validPodIssuanceAuthorization(authorization))
  throw new Error('STORE_POD_ISSUANCE_SIGNER_INVALID')
 canonicalPodIssuanceMessage({...issuance,keyId:authorization.keyId})
 const inserted=await issuerSession.query(
  'SELECT private.issue_evo_store_pod_address_authorized('+
  '$1::text,$2::uuid,$3::uuid,$4::text,$5::bytea,'+
  '$6::text,$7::bigint,$8::bytea) AS id',
  [authorization.keyId,issuance.customerId,issuance.addressId,
   lookupDigest,tokenDigest,nonce,issuance.issuedAt,
   authorization.signature],
 )
 if(inserted.rows.length!==1||typeof inserted.rows[0].id!=='string'
  ||!UUID.test(inserted.rows[0].id))
  throw new Error('STORE_POD_CAPABILITY_ADDRESS_UNAVAILABLE')
 return {token,proof,nonce,lookupDigest}
}
