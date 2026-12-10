'use server'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {revalidatePath} from 'next/cache'
export async function advanceStoreShipment(orderId:string,status:string,courier:string|null,tracking:string|null){
 const actor=await requireAdmin()
 if(process.env.STORE_MANUAL_FULFILMENT_ENABLED!=='true')return {ok:false,message:'Manual fulfilment is disabled.'}
 if(typeof orderId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)||!['processing','packed','shipped','delivered'].includes(status))return {ok:false,message:'Invalid order or status.'}
 if(status==='shipped'&&(typeof courier!=='string'||typeof tracking!=='string'||!courier.trim()||!tracking.trim()||courier.length>80||tracking.length>100))return {ok:false,message:'Courier and tracking number are required.'}
 if(status!=='shipped'&&(courier!==null||tracking!==null))return {ok:false,message:'Unexpected shipment details.'}
 try{
 const {data,error}=await createServiceRoleClient().rpc('advance_server_store_shipment',{p_order_id:orderId,p_actor_id:actor.id,p_status:status,p_courier:courier,p_tracking_number:tracking})
 if(error||data?.status!==status)return {ok:false,message:'Shipment update rejected. Check the current order and payment status.'}
 revalidatePath('/admin/store/orders/'+orderId);revalidatePath('/account/orders/'+orderId)
 return {ok:true,message:'Shipment status updated.'}
 }catch{return {ok:false,message:'Shipment update unavailable.'}}
}
