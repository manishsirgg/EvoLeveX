import 'server-only'
import {createHash,randomBytes,type KeyObject} from 'node:crypto'
import {
 digestPodCustomerLookup,signPodCustomerLookup,
 type PodCustomerLookupClaims,type SignedPodCustomerLookup,
} from './pod-signed-customer-lookup'
import type {PodInputLookup} from './pod-authoritative-input-resolver'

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
 nowMs=Date.now(),
):Promise<IssuedPodAddressCapability>{
 if(!verified||typeof verified.authenticatedCustomerId!=='string'
  ||!UUID.test(verified.authenticatedCustomerId)
  ||typeof verified.issuerId!=='string'||!UUID.test(verified.issuerId)
  ||!input||typeof input.customerId!=='string'
  ||verified.authenticatedCustomerId.toLowerCase()!==input.customerId.toLowerCase()
  ||!Number.isSafeInteger(nowMs)
  ||privateKey.asymmetricKeyType!=='ed25519')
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
 const nonce=randomBytes(24).toString('hex')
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

 // No direct address projection or other customer fields are returned.
 // Requires independent, unprovisioned issuer role privileges; denied on
 // current Supabase installation. Timestamp/TTL are database-authoritative.
 const inserted=await issuerSession.query(
  'INSERT INTO private.evo_store_pod_address_lookup_capabilities '+
  '(customer_id,address_id,lookup_digest,token_digest,expires_at) '+
  'SELECT a.user_id,a.id,$3::text,$4::bytea,'+
  "statement_timestamp()+interval '45 seconds' "+
  'FROM public.addresses a '+
  'WHERE a.id=$2::uuid AND a.user_id=$1::uuid '+
  'RETURNING id',
  [verified.authenticatedCustomerId,input.addressId,
   lookupDigest,tokenDigest],
 )
 if(inserted.rows.length!==1||typeof inserted.rows[0].id!=='string'
  ||!UUID.test(inserted.rows[0].id))
  throw new Error('STORE_POD_CAPABILITY_ADDRESS_UNAVAILABLE')
 return {token,proof,nonce,lookupDigest}
}
