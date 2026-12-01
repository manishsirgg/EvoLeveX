import 'server-only'
import {type KeyObject} from 'node:crypto'
import {verifyPodCustomerLookup,type SignedPodCustomerLookup}
 from './pod-signed-customer-lookup'
import {resolveAuthoritativePodInputs,type PodInputLookup,
 type PodInputSession,type ResolvedPodInputs}
 from './pod-authoritative-input-resolver'

/** Staged signed lookup gate; only a separately authenticated trusted
 * issuer may create the proof, and the reader login remains distinct.
 * Does not confer SQL permissions or establish nonce uniqueness.
 */
export async function resolveSignedPodCustomerLookup(
 input:PodInputLookup,proof:SignedPodCustomerLookup,
 expectedIssuerId:string,authenticatedCustomerId:string,
 expectedNonce:string,publicKey:KeyObject,readerSession:PodInputSession,
 capabilityToken:string,now=Date.now(),
):Promise<ResolvedPodInputs>{
 const claims=verifyPodCustomerLookup(proof,input,expectedIssuerId,authenticatedCustomerId,
  expectedNonce,publicKey,now)
 return resolveAuthoritativePodInputs(input,readerSession,{
  token:capabilityToken,lookupDigest:claims.lookupDigest,
 })
}
