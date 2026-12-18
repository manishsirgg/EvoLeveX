import 'server-only'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {requireAdmin} from '@/lib/admin-auth'
export async function getStoreTransactionalMessageStatuses(orderId:string){
 await requireAdmin()
 try{
 const {data,error}=await createServiceRoleClient().from('evo_store_transactional_messages').select('event,state,reason').eq('order_id',orderId).order('created_at')
 return {rows:error?[]:data??[],error:Boolean(error)}
 }catch{return {rows:[],error:true}}
}
