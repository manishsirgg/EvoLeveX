import 'server-only'
import {createClient} from '@supabase/supabase-js'
import type {PodCustomerAuth} from './pod-customer-session-verifier'

/** Dedicated server-side Supabase Auth verifier. Uses only publishable key
 * and per-request bearer token for auth.getUser(), never a service-role key,
 * decoded JWT, user_metadata or cached getSession() identity.
 *
 * Construct inside a trusted isolated worker with independently configured
 * project URL and publishable key. Do not expose as an HTTP endpoint.
 */
export function createPodSupabaseCustomerAuth(
 url:string,publishableKey:string,
):PodCustomerAuth{
 let parsed:URL
 try{parsed=new URL(url)}catch{throw new Error('STORE_POD_AUTH_CONFIG_INVALID')}
 if(parsed.protocol!=='https:'||!parsed.hostname.endsWith('.supabase.co')
  ||parsed.username||parsed.password||parsed.search||parsed.hash
  ||typeof publishableKey!=='string'||publishableKey.length<8)
  throw new Error('STORE_POD_AUTH_CONFIG_INVALID')
 const supabase=createClient(url,publishableKey,{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
 })
 return {
  async getUser(token:string){
   const {data,error}=await supabase.auth.getUser(token)
   return {data:{user:data?.user?{id:data.user.id}:null},error}
  },
 }
}
