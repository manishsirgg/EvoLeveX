import 'server-only'
import {
 authorizePodIssuanceWithFreshCustomerAuth,
 type PodSignerRequest,type PodSignerDependencies,
} from './pod-authenticated-issuance-signer-policy'
import type {PodIssuanceAuthorization} from './pod-issuance-authorization'

/**
 * Internal signer entry point, NOT an HTTP handler or worker deployment.
 * Dependencies must be created inside the independently isolated signer:
 * - server-owned Supabase getUser token verifier
 * - signer-only HMAC key reference/material
 * - authenticated, rate-limited internal transport
 *
 * Do not import this entry point into customer-facing routes or the SQL
 * issuer process. No service credentials are loaded by this module.
 */
export async function signPodAddressAuthorizationInIsolatedService(
 request:PodSignerRequest,
 deps:PodSignerDependencies,
):Promise<PodIssuanceAuthorization>{
 return authorizePodIssuanceWithFreshCustomerAuth(request,deps)
}
