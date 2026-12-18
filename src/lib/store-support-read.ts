import type {SupabaseClient} from '@supabase/supabase-js'
export type StoreSupportRequest={id:string;order_id:string;request_type:string;reason:string;state:string;response:string|null;created_at:string;updated_at:string}
export const supportColumns='id,order_id,request_type,reason,state,response,created_at,updated_at'
export async function getCustomerSupportRequests(db:SupabaseClient,orderId:string,userId:string){
 const {data,error}=await db.from('evo_store_support_requests').select(supportColumns).eq('order_id',orderId).eq('user_id',userId).order('created_at',{ascending:false}).limit(20)
 return {requests:(data??[]) as StoreSupportRequest[],error:Boolean(error)}
}
