import { NextRequest, NextResponse } from 'next/server'
import { storeCustomerPaymentEnabled } from '@/lib/store-customer-payment-enabled'
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { isSameOrigin } from '@/lib/view-tracking'
import { createStoreRazorpayProviderOrder } from '@/lib/store-razorpay-create-order'
import { fetchVerifiedStoreProviderOrder } from '@/lib/store-razorpay-provider-read'
import { parseTrustedStoreAmount } from '@/lib/store-provider-amount'
import { toRazorpaySubunits } from '@/lib/razorpay-money'
import { isSupportedCurrency } from '@/lib/currency'

export const runtime='nodejs'
export const dynamic='force-dynamic'
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
function json(body:object,status=200){return NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}})}
export async function POST(request:NextRequest){
 if(!isSameOrigin(request)) return json({error:'Invalid origin'},403)
 if(!storeCustomerPaymentEnabled())return json({error:'Store payment unavailable'},503)
 let body:unknown
 try{const raw=await request.text();if(new TextEncoder().encode(raw).byteLength>512)return json({error:'Invalid request'},400);body=JSON.parse(raw)}
 catch{return json({error:'Invalid request'},400)}
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==1
 ||!('order_id' in body)||typeof body.order_id!=='string'||!UUID.test(body.order_id))
 return json({error:'Invalid request'},400)
 const supabase=await createClient()
 const {data:{user},error:authError}=await supabase.auth.getUser()
 if(authError||!user)return json({error:'Sign in required'},401)
 try{
 const service=createServiceRoleClient()
 const {data,error}=await service.rpc('claim_server_store_live_dispatch',{p_order_id:body.order_id,p_user_id:user.id})
 if(error||!data||typeof data!=='object'||Array.isArray(data))return json({error:'Live dispatch unavailable or requires reconciliation'},409)
 const a=data as Record<string,unknown>
 if(a.order_id!==body.order_id||typeof a.attempt_id!=='string'||!UUID.test(a.attempt_id)
 ||typeof a.intent_id!=='string'||!UUID.test(a.intent_id)||typeof a.receipt!=='string'
 ||a.receipt!=='evs_'+a.intent_id.replaceAll('-','')||typeof a.currency!=='string'||!isSupportedCurrency(a.currency))
 return json({error:'Live dispatch requires reconciliation'},409)
 const amount=parseTrustedStoreAmount(a.amount,a.currency)
 const attempt={attemptId:a.attempt_id,intentId:a.intent_id,orderId:body.order_id,receipt:a.receipt,amount,currency:a.currency,state:'prepared' as const}
 // The atomic RPC committed the one-way claim BEFORE this call. No retry.
 const created=await createStoreRazorpayProviderOrder(attempt,toRazorpaySubunits(amount,a.currency))
 const evidence=await fetchVerifiedStoreProviderOrder({providerOrderId:created.id,receipt:attempt.receipt,amount,currency:a.currency})
 const {data:recorded,error:recordError}=await service.rpc('bind_server_store_live_provider_order',{
 p_order_id:body.order_id,p_user_id:user.id,p_attempt_id:attempt.attemptId,
 p_provider_order_id:evidence.id,p_receipt:evidence.receipt,p_amount:amount,p_currency:evidence.currency,
 })
 if(recordError||!recorded||recorded.bound!==true||recorded.payment_ready!==false||recorded.provider_order_id!==evidence.id)
 return json({error:'Live dispatch requires reconciliation'},409)
 if(recorded.order_id!==body.order_id||typeof recorded.payment_id!=='string'||!UUID.test(recorded.payment_id))return json({error:'Payment requires reconciliation'},409)
 return json({orderId:body.order_id,paymentId:recorded.payment_id,providerOrderId:evidence.id,amount:toRazorpaySubunits(amount,a.currency),currency:a.currency,keyId:process.env.RAZORPAY_KEY_ID})
 }catch{return json({error:'Live dispatch requires reconciliation'},503)}
}
