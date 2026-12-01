import 'server-only'
import type {TrustedPodQuoteEvidence} from './pod-restricted-quote-contract'

type QueryResult=Readonly<{rows:readonly Record<string,unknown>[]}>
export type PodQuoteRestrictedSession=Readonly<{
 query:(sql:string,params?:readonly unknown[])=>Promise<QueryResult>
}>

/** @deprecated Disabled permanently. Unsigned POD writes must never bypass
 * mandatory signed-intent consumption. Use the isolated signed atomic
 * adapter after independent validation and explicit worker authorization.
 * Kept as a fail-closed compatibility symbol for existing imports only.
 */
export async function persistPreparedPodQuoteWithRestrictedSession(
 _evidence:TrustedPodQuoteEvidence,
 _session:PodQuoteRestrictedSession,
 _nowMs=Date.now(),
):Promise<string>{
 throw new Error('STORE_POD_UNSIGNED_QUOTE_WRITER_DISABLED')
}
