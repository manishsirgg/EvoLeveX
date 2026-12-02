import {createHmac,timingSafeEqual} from 'node:crypto'

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const HEX64=/^[a-f0-9]{64}$/
const HEX32=/^[a-f0-9]{32}$/
const KEY_ID=/^[a-z0-9][a-z0-9_-]{0,63}$/

export type PodIssuanceTuple=Readonly<{
 keyId:string;customerId:string;addressId:string
 lookupDigest:string;tokenDigest:string;nonce:string;issuedAt:number
}>
export type PodIssuanceAuthorization=Readonly<{
 keyId:string;signature:Buffer
}>
export type PodIndependentIssuanceSigner=(
 tuple:Readonly<Omit<PodIssuanceTuple,'keyId'>>
)=>Promise<PodIssuanceAuthorization>

/** Exact SQL domain-separated payload for PR #393's verifier.
 * Do not concatenate unvalidated or user-originated arbitrary strings.
 */
export function canonicalPodIssuanceMessage(tuple:PodIssuanceTuple):string{
 if(!tuple||!KEY_ID.test(tuple.keyId)
  ||!UUID.test(tuple.customerId)||!UUID.test(tuple.addressId)
  ||!HEX64.test(tuple.lookupDigest)||!HEX64.test(tuple.tokenDigest)
  ||!HEX32.test(tuple.nonce)
  ||!Number.isSafeInteger(tuple.issuedAt)||tuple.issuedAt<0)
  throw new Error('STORE_POD_ISSUANCE_TUPLE_INVALID')
 return ['EVO-POD-ADDRESS-ISSUE-v1',tuple.keyId,
  tuple.customerId.toLowerCase(),tuple.addressId.toLowerCase(),
  tuple.lookupDigest,tuple.tokenDigest,tuple.nonce,
  String(tuple.issuedAt)].join('|')
}

/** Only an independently authenticated signer service should call this.
 * Never construct an HMAC key from environment variables in the SQL issuer.
 */
export function signPodIssuanceTuple(
 tuple:PodIssuanceTuple,secret:Buffer,
):Buffer{
 if(!Buffer.isBuffer(secret)||secret.length!==32)
  throw new Error('STORE_POD_ISSUANCE_SIGNER_KEY_INVALID')
 return createHmac('sha256',secret).update(canonicalPodIssuanceMessage(tuple),'utf8').digest()
}

/** Sanity-check signature shape before passing to narrow SQL function;
 * actual authentication happens in the database's HMAC verification.
 */
export function validPodIssuanceAuthorization(
 result:PodIssuanceAuthorization,
):boolean{
 return !!result&&typeof result.keyId==='string'
  &&KEY_ID.test(result.keyId)
  &&Buffer.isBuffer(result.signature)
  &&result.signature.length===32
}
