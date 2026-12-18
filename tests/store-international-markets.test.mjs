import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {normalizeShippingCountry,shippingCountryName,shippingCountries} from '../src/lib/shipping-countries.ts'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('global ISO country selection and legacy India compatibility',()=>{
 assert.equal(shippingCountries.length,249)
 for(const [input,expected] of [['India','IN'],[' in ','IN'],['United States','US'],['USA','US'],['UK','GB'],['UAE','AE'],['Japan','JP']]) assert.equal(normalizeShippingCountry(input),expected)
 for(const input of ['XX','ZZ','invalid',null,'__proto__'])assert.equal(normalizeShippingCountry(input),null)
 assert.equal(shippingCountryName('US'),'United States')
})
test('country validation is shared by add and edit',()=>{
 const action=read('src/app/account/addresses/actions.ts')
 assert.equal((action.match(/country=normalizeShippingCountry/g)||[]).length,2)
 for(const path of ['src/app/account/addresses/add-address-form.tsx','src/app/account/addresses/edit-address-form.tsx','src/components/store/store-checkout-review.tsx'])assert.match(read(path),/<ShippingCountrySelect/)
})
test('early availability checks precede inventory reservation, use server currency and owner address',()=>{
 const route=read('src/app/api/store/checkout/reserve/route.ts')
 assert.ok(route.indexOf("rpc('check_store_merchant_market'")<route.indexOf("rpc('create_evo_store_checkout'"))
 assert.match(route,/p_variant_ids:items.map/)
 assert.match(route,/market.status!=='ready'/)
 const sql=read('supabase/manual/494_store_international_markets.sql')
 assert.match(sql,/a.user_id=auth.uid\(\)/)
 assert.match(sql,/c.enabled AND c.shipping_tax_reviewed AND c.import_duties_reviewed/)
 assert.match(sql,/r.import_duties_amount=0/)
})
test('activation requires staff attestation, merchant variants and excludes conflicts',()=>{
 const sql=read('supabase/manual/494_store_international_markets.sql')
 assert.match(sql,/p_confirmed IS DISTINCT FROM true/)
 assert.match(sql,/NOT EXISTS\(SELECT 1 FROM private.evo_store_printful_product_maps/)
 assert.match(sql,/EXISTING_POLICY_CONFLICT/)
 assert.match(sql,/TO service_role/)
 assert.match(sql,/UPDATE private.evo_store_global_financial_clearances SET enabled=false/)
 // No deployment-time policy creation: all writes live inside guarded functions.
 assert.match(sql,/BEGIN;\nCREATE FUNCTION/)
})
