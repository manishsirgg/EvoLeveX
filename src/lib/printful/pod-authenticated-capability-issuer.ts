import 'server-only'
import {type KeyObject} from 'node:crypto'
import type {PodInputLookup} from './pod-authoritative-input-resolver'
import type {PodIndependentIssuanceSigner} from './pod-issuance-authorization'
import {
 authenticatePodLookupCustomer,type PodCustomerAuth,
} from './pod-customer-session-verifier'
import {
 issueSignedPodAddressCapability,type PodCapabilityIssuerSession,
 type IssuedPodAddressCapability,
} from './pod-trusted-capability-issuer'

/** The only staged composition path between live Supabase user validation and
 * address capability issuance. No customer route or credentials are supplied.
 * The auth client, access token, issuer key and dedicated PostgreSQL session
 * MUST be injected by an independently authenticated internal worker.
 */
export async function authenticateAndIssuePodAddressCapability(
 input:PodInputLookup,
 accessToken:string,
 trustedIssuerId:string,
 auth:PodCustomerAuth,
 issuerPrivateKey:KeyObject,
 issuerSession:PodCapabilityIssuerSession,
 independentSigner:PodIndependentIssuanceSigner,
 nowMs=Date.now(),
):Promise<IssuedPodAddressCapability>{
 // Real user ID comes from remotely verified auth.getUser(accessToken), not
 // from cart.customerId, JWT decoding, metadata, or client-supplied claims.
 const verified=await authenticatePodLookupCustomer(accessToken,input,auth)
 return issueSignedPodAddressCapability(input,{
  authenticatedCustomerId:verified.customerId,
  issuerId:trustedIssuerId,
 },issuerPrivateKey,issuerSession,independentSigner,nowMs)
}
