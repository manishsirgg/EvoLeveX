import 'server-only'
import type {SupabaseClient} from '@supabase/supabase-js'
export type StoreShipment={status:string;courier:string|null;tracking_number:string|null;processing_at:string;packed_at:string|null;shipped_at:string|null;delivered_at:string|null}
export async function getStoreShipment(db:SupabaseClient,orderId:string){
 const {data,error}=await db.from('evo_store_shipments').select('status,courier,tracking_number,processing_at,packed_at,shipped_at,delivered_at').eq('order_id',orderId).maybeSingle()
 return {shipment:data as StoreShipment|null,error:Boolean(error)}
}
