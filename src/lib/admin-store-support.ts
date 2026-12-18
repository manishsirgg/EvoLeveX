import 'server-only'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {supportColumns,type StoreSupportRequest} from '@/lib/store-support-read'
export async function getAdminStoreRequests(closed:boolean){
 await requireAdmin()
 try{
 const result=await createServiceRoleClient().from('evo_store_support_requests').select(supportColumns).in('state',closed?['resolved','declined','withdrawn']:['requested','in_review']).order('created_at',{ascending:!closed}).limit(50)
 return {requests:(result.data??[]) as StoreSupportRequest[],error:Boolean(result.error)}
 }catch{return {requests:[] as StoreSupportRequest[],error:true}}
}
export async function getAdminOpenStoreRequests(orderId:string){
 await requireAdmin()
 try{
 const result=await createServiceRoleClient().from('evo_store_support_requests').select('id,request_type,state').eq('order_id',orderId).in('state',['requested','in_review'])
 return {requests:result.data??[],error:Boolean(result.error)}
 }catch{return {requests:[],error:true}}
}
