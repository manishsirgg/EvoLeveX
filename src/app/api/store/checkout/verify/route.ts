import {NextRequest,NextResponse} from 'next/server'
import {createClient} from '@/lib/supabase/server'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {isSameOrigin} from '@/lib/view-tracking'
import {parseRazorpayCheckoutCallback} from '@/lib/razorpay-checkout-callback'
import {fetchRazorpayPayment,verifyRazorpayCheckoutSignature} from '@/lib/razorpay'
import {validateStoreCapture} from '@/lib/store-capture-verification'
function json(body:object,status=200){return NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}})}
export async function POST(request:NextRequest){
 if(!isSameOrigin(request))return json({error:'Invalid origin'},403)
 // Verification remains available after purchase activation is switched off.
 if(!process.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_'))return json({error:'Verification unavailable'},503)
 let body:unknown
 try{const raw=await request.text();if(new TextEncoder().encode(raw).byteLength>1024)return json({error:'Invalid request'},400);body=JSON.parse(raw)}catch{return json({error:'Invalid request'},400)}
 const value=parseRazorpayCheckoutCallback(body)
 if(!value)return json({error:'Invalid request'},400)
 const supabase=await createClient()
 const {data:{user},error:authError}=await supabase.auth.getUser()
 if(authError||!user)return json({error:'Sign in required'},401)
 const {data:payment,error}=await supabase.from('payments').select('order_id,provider_order_id,amount,currency').eq('id',value.paymentId).eq('provider','razorpay').maybeSingle()
 if(error||!payment||payment.provider_order_id!==value.razorpayOrderId)return json({error:'Payment unavailable'},404)
 const {data:order,error:orderError}=await supabase.from('orders').select('id').eq('id',payment.order_id).eq('user_id',user.id).maybeSingle()
 if(orderError||!order)return json({error:'Payment unavailable'},404)
 try{
 if(!verifyRazorpayCheckoutSignature(payment.provider_order_id,value.razorpayPaymentId,value.razorpaySignature))return json({error:'Invalid signature'},400)
 const canonical=await fetchRazorpayPayment(value.razorpayPaymentId)
 const evidence=validateStoreCapture(canonical,{paymentId:value.razorpayPaymentId,orderId:payment.provider_order_id,amount:String(payment.amount),currency:payment.currency})
 const {data,error:confirmError}=await createServiceRoleClient().rpc('confirm_server_store_capture',{
 p_payment_id:value.paymentId,p_user_id:user.id,p_provider_order_id:evidence.providerOrderId,p_provider_payment_id:evidence.providerPaymentId,p_amount_subunits:evidence.amountSubunits,p_currency:evidence.currency})
 if(confirmError||!data||data.settled!==true||data.order_id!==order.id)return json({error:'Payment requires reconciliation'},409)
 return json({orderId:order.id,paymentStatus:'paid',orderStatus:'confirmed'})
 }catch{return json({error:'Payment verification incomplete'},503)}
}
