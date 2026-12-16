import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const read=(p)=>readFile(new URL('../'+p,import.meta.url),'utf8')

test('checkout loads only authenticated customer address descriptions even before reservations launch',async()=>{
 const page=await read('src/app/(site)/store/checkout/page.tsx')
 assert.ok(page.includes("supabase.auth.getUser()"))
 assert.ok(page.includes('isSignedIn = true'))
 assert.ok(page.indexOf('if (!authError && user)')<page.indexOf(".from('addresses')"))
 for(const marker of [".eq('user_id',user.id)","full_name,phone,address_line1,address_line2,landmark,city,state,postal_code,country","order('is_default',{ascending:false})","typeof a.full_name === 'string'"])assert.ok(page.includes(marker),marker)
 assert.doesNotMatch(page,/service_role|createAdminClient/)
})

test('checkout displays recognizable selected address without allowing reselection after reservation',async()=>{
 const component=await read('src/components/store/store-checkout-review.tsx')
 for(const marker of ["selectedAddressDetails=addresses.find(a=>a.id===selectedAddress)","address.full_name","address.city","address.postal_code","Deliver to {selectedAddressDetails.full_name}","reservationResult==='created'","disabled={addressLocked||showAddressForm}","href=\"/account/addresses\""])assert.ok(component.includes(marker),marker)
 assert.ok(component.includes("address_id:selectedAddress"))
 assert.ok(component.includes("const addressLocked=submitting||reservationResult==='created'"))
 assert.ok(component.includes('!selectedAddressDetails||addressLoadFailed||showAddressForm'))
 assert.ok(component.includes('result.addressId&&result.success'))
 assert.ok(component.includes('setAddressId(id)'))
 assert.ok(component.includes('router.refresh()'))
 assert.ok(component.includes('payment_enabled!==false'))
})
