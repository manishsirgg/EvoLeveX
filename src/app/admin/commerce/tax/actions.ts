'use server'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {parseSupplierSettings,parseTaxClassification} from '@/lib/commerce-tax-settings'
import {revalidatePath} from 'next/cache'
import {redirect} from 'next/navigation'

const path='/admin/commerce/tax'
export async function saveSupplierSettings(form:FormData){
 const actor=await requireAdmin()
 let success=false
 try{
 const values=parseSupplierSettings(form)
 const result=await createServiceRoleClient().from('evo_commerce_invoice_settings').update({...values,updated_at:new Date().toISOString(),updated_by:actor.id}).eq('id',1).select('id').single()
 success=!result.error&&Boolean(result.data)
 }catch{/* Validation and persistence errors are shown without provider internals. */}
 revalidatePath(path)
 redirect(path+'?result='+(success?'supplier_saved':'save_failed'))
}
export async function saveTaxClassification(form:FormData){
 const actor=await requireAdmin()
 let success=false
 try{
 const {id,values}=parseTaxClassification(form)
 const db=createServiceRoleClient()
 const row={...values,updated_at:new Date().toISOString(),updated_by:actor.id}
 const result=id?await db.from('evo_commerce_tax_classifications').update(row).eq('id',id).select('id').single():await db.from('evo_commerce_tax_classifications').insert(row).select('id').single()
 success=!result.error&&Boolean(result.data)
 }catch{/* Do not expose provider errors or untrusted form values. */}
 revalidatePath(path)
 redirect(path+'?result='+(success?'classification_saved':'save_failed'))
}
