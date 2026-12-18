'use server'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {normalizeShippingCountry} from '@/lib/shipping-countries'
import {isSupportedCurrency} from '@/lib/currency'
import {isStoreVariantId} from '@/lib/store-cart'
import {redirect} from 'next/navigation'
import {revalidatePath} from 'next/cache'

export async function saveStoreMarket(form:FormData){
 const user=await requireAdmin()
 const country=normalizeShippingCountry(form.get('country'))
 const currency=form.get('currency'),variant=form.get('variant'),rate=form.get('rate'),reference=form.get('reference')
 let outcome='invalid'
 if(country&&isSupportedCurrency(currency)&&isStoreVariantId(variant)&&typeof rate==='string'&&/^\d{1,3}(?:\.\d{1,3})?$/.test(rate)&&Number(rate)<=100&&typeof reference==='string'&&reference.trim().length>=12&&reference.trim().length<=500&&form.get('confirmed')==='yes'){
  try{
   const {data,error}=await createServiceRoleClient().rpc('save_server_store_market',{p_actor:user.id,p_country:country,p_currency:currency,p_variant_id:variant,p_rate:Number(rate),p_reference:reference,p_confirmed:true})
   outcome=!error&&data===true?'saved':error?.message==='EXISTING_POLICY_CONFLICT'?'conflict':'failed'
  }catch{outcome='failed'}
 }
 revalidatePath('/admin/store/markets')
 redirect('/admin/store/markets?outcome='+outcome)
}
export async function pauseStoreMarket(form:FormData){
 const user=await requireAdmin()
 const country=normalizeShippingCountry(form.get('country')),currency=form.get('currency')
 let outcome='invalid'
 if(country&&isSupportedCurrency(currency)&&form.get('pause')==='yes'){
  try{
   const {data,error}=await createServiceRoleClient().rpc('pause_server_store_market',{p_actor:user.id,p_country:country,p_currency:currency})
   outcome=!error&&data===true?'paused':'failed'
  }catch{outcome='failed'}
 }
 revalidatePath('/admin/store/markets')
 redirect('/admin/store/markets?outcome='+outcome)
}
