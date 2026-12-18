import 'server-only'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
export type SupplierSettings={legal_name:string;trade_name:string;gstin:string;registered_address:string;state_code:string;registration_type:string;review_reference:string;invoice_prefix:string}
export type Classification={id:string;catalog_group:string;product_scope:string;market:string;classification_code:string;treatment:string;tax_rate:number|string|null;review_reference:string}
export async function getCommerceTaxSettings(){
 await requireAdmin()
 try{
 const db=createServiceRoleClient()
 const [supplier,classes]=await Promise.all([
  db.from('evo_commerce_invoice_settings').select('legal_name,trade_name,gstin,registered_address,state_code,registration_type,review_reference,invoice_prefix').eq('id',1).single(),
  db.from('evo_commerce_tax_classifications').select('id,catalog_group,product_scope,market,classification_code,treatment,tax_rate,review_reference').order('catalog_group').order('product_scope').limit(100),
 ])
 return {supplier:supplier.data as SupplierSettings|null,classifications:(classes.data??[]) as Classification[],error:Boolean(supplier.error||classes.error)}
 }catch{return {supplier:null,classifications:[] as Classification[],error:true}}
}
