'use server'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {parseRequestText,validRequestId,validStaffTransition} from '@/lib/store-support-requests'
import {revalidatePath} from 'next/cache'
import {redirect} from 'next/navigation'
export async function reviewStoreRequest(form:FormData){
 const actor=await requireAdmin()
 const id=form.get('id'),from=form.get('state'),to=form.get('next_state'),response=parseRequestText(form.get('response'),10,1000)
 if(!validRequestId(id)||typeof from!=='string'||typeof to!=='string'||!validStaffTransition(from,to)||(to!=='in_review'&&!response))redirect('/admin/store/support?result=failed')
 let orderId:string|null=null
 try{
 const result=await createServiceRoleClient().from('evo_store_support_requests').update({state:to,response,handled_by:actor.id,updated_at:new Date().toISOString()}).eq('id',id).eq('state',from).select('order_id').maybeSingle()
 if(!result.error&&result.data)orderId=result.data.order_id
 }catch{/* No resolution inferred. */}
 if(orderId){revalidatePath('/account/orders/'+orderId);revalidatePath('/admin/store/orders/'+orderId)}
 revalidatePath('/admin/store/support')
 redirect('/admin/store/support?result='+(orderId?'saved':'failed'))
}
