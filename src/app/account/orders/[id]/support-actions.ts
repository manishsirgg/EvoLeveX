'use server'
import {createClient} from '@/lib/supabase/server'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {getCustomerOrder,isUuid} from '@/lib/customer-orders'
import {getStoreShipment} from '@/lib/store-shipment'
import {eligibleStoreRequests,parseRequestText,validRequestId} from '@/lib/store-support-requests'
import {revalidatePath} from 'next/cache'
import {redirect} from 'next/navigation'

function finish(orderId:string,result:string):never{
 revalidatePath('/account/orders/'+orderId)
 revalidatePath('/admin/store/support')
 revalidatePath('/admin/store/orders/'+orderId)
 redirect('/account/orders/'+orderId+'?support='+result)
}
export async function submitStoreRequest(orderId:string,form:FormData){
 if(!isUuid(orderId))redirect('/account/orders')
 const db=await createClient(),{data:{user},error:authError}=await db.auth.getUser()
 if(authError||!user)redirect('/auth/login')
 const owner=await db.from('orders').select('id').eq('id',orderId).eq('user_id',user.id).maybeSingle()
 if(owner.error||!owner.data)redirect('/account/orders')
 const reason=parseRequestText(form.get('reason'),10,1000),type=form.get('request_type')
 const order=await getCustomerOrder(db,orderId)
 if(order.error||!order.data||!reason||typeof type!=='string')finish(orderId,'failed')
 const ship=await getStoreShipment(db,orderId)
 const options=eligibleStoreRequests(order.data,ship.shipment?.status??null,!ship.error)
 if(!options.some(x=>x===type))finish(orderId,'ineligible')
 let result='failed'
 try{
 const saved=await createServiceRoleClient().from('evo_store_support_requests').insert({order_id:orderId,user_id:user.id,request_type:type,reason}).select('id').single()
 result=saved.error?.code==='23505'?'already_open':!saved.error&&saved.data?'submitted':'failed'
 }catch{/* No request state is inferred from transport failure. */}
 finish(orderId,result)
}
export async function withdrawStoreRequest(orderId:string,form:FormData){
 const id=form.get('request_id')
 if(!isUuid(orderId)||!validRequestId(id))redirect('/account/orders')
 const db=await createClient(),{data:{user},error}=await db.auth.getUser()
 if(error||!user)redirect('/auth/login')
 let result='failed'
 try{
 const changed=await createServiceRoleClient().from('evo_store_support_requests').update({state:'withdrawn',handled_by:user.id,response:null,updated_at:new Date().toISOString()}).eq('id',id).eq('order_id',orderId).eq('user_id',user.id).in('state',['requested','in_review']).select('id').maybeSingle()
 if(!changed.error&&changed.data)result='withdrawn'
 }catch{/* No state change inferred. */}
 finish(orderId,result)
}
