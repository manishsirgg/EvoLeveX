import type {PodInputLookup} from './pod-authoritative-input-resolver'

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const MAX_TOKEN_LENGTH=8192

/** The auth dependency must be a SERVER-OWNED Supabase Auth client.
 * getUser(accessToken) performs a network-backed user validation; do not
 * substitute getSession(), decode a JWT, or trust caller-supplied user data.
 */
export type PodCustomerAuth=Readonly<{
 getUser:(token:string)=>Promise<Readonly<{
  data:Readonly<{user:Readonly<{id:string}>|null}>|null
  error:unknown
 }>>
}>
export type VerifiedPodLookupCustomer=Readonly<{
 customerId:string
}>

/** Pure, testable boundary. No capabilities or privileges are minted here.
 * The caller MUST provide an independently acquired access token associated
 * with the request, not a bearer included inside an arbitrary cart object.
 */
export async function authenticatePodLookupCustomer(
 accessToken:string,input:PodInputLookup,auth:PodCustomerAuth,
):Promise<VerifiedPodLookupCustomer>{
 if(typeof accessToken!=='string'||accessToken.length<16
  ||accessToken.length>MAX_TOKEN_LENGTH||/\s/.test(accessToken)
  ||!input||typeof input.customerId!=='string'
  ||!UUID.test(input.customerId)||!auth||typeof auth.getUser!=='function')
  throw new Error('STORE_POD_CUSTOMER_AUTH_DENIED')
 let result:Awaited<ReturnType<PodCustomerAuth['getUser']>>
 try{result=await auth.getUser(accessToken)}
 catch{throw new Error('STORE_POD_CUSTOMER_AUTH_DENIED')}
 const id=result?.data?.user?.id
 if(result?.error||typeof id!=='string'||!UUID.test(id)
  ||id.toLowerCase()!==input.customerId.toLowerCase())
  throw new Error('STORE_POD_CUSTOMER_AUTH_DENIED')
 return Object.freeze({customerId:id})
}
