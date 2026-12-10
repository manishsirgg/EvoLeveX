'use server'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {revalidatePath} from 'next/cache'
export async function retireExpiredStoreOrder(orderId:string){
 const actor=await requireAdmin()
 if(!process.env.STORE_OPERATOR_EXPIRY_ENABLED||process.env.STORE_OPERATOR_EXPIRY_ENABLED!=='true')return {ok:false,message:'Expiry reconciliation is disabled.'}
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId))return {ok:false,message:'Invalid order.'}
 try{
  const {data,error}=await createServiceRoleClient().rpc('retire_server_store_expired_order',{p_order_id:orderId,p_operator_id:actor.id})
  if(error||data?.retired!==true)return {ok:false,message:'Order cannot be retired. Review payment reconciliation.'}
  revalidatePath('/admin/store/orders/'+orderId)
  return {ok:true,message:'Expired reservation released. Any late capture requires refund reconciliation.'}
 }catch{return {ok:false,message:'Reconciliation unavailable.'}}
}
