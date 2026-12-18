import 'server-only'
import {createClient} from '@/lib/supabase/server'

export type AdminStoreOrder={
 id:string;status:string;payment_status:string;total_amount:string|number;
 currency:string;created_at:string;checkout_expires_at:string|null;
 order_items:{source:string}[]
}

/** Cookie-authenticated, staff-RLS-scoped read. Does not use a privileged database client. */
export async function getAdminStoreOrders():Promise<{orders:AdminStoreOrder[];error:boolean;shipmentStatuses:Record<string,string>;trackingAvailable:boolean}>{
 const db=await createClient()
 const {data,error}=await db.from('orders')
  .select('id,status,payment_status,total_amount,currency,created_at,checkout_expires_at,order_items!inner(source)')
  .eq('order_items.source','store')
  .order('created_at',{ascending:false})
  .limit(50)
 if(error)return {orders:[],error:true,shipmentStatuses:{},trackingAvailable:false}
 const orders=(data??[]) as AdminStoreOrder[]
 if(process.env.STORE_MANUAL_FULFILMENT_ENABLED!=='true')return {orders,error:false,shipmentStatuses:{},trackingAvailable:false}
 if(!orders.length)return {orders,error:false,shipmentStatuses:{},trackingAvailable:true}
 const shipping=await db.from('evo_store_shipments').select('order_id,status').in('order_id',orders.map(o=>o.id))
 return {orders,error:false,shipmentStatuses:shipping.error?{}:Object.fromEntries((shipping.data??[]).map(s=>[s.order_id,s.status])),trackingAvailable:!shipping.error}
}
