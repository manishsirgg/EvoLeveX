import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8')
test('catalog, cart and reservation share the canonical database price resolver',async()=>{
 const sql=await read('supabase/migrations/20261218030200_unified_usd_master_pricing.sql')
 const catalog=await read('src/lib/storefront.ts')
 const cart=await read('src/lib/store-cart-resolver.ts')
 for(const source of [catalog,cart])assert.ok(source.includes("rpc('get_evo_store_effective_prices'"))
 assert.ok(sql.includes('private.resolve_evo_store_variant_price(v.id,currency_code)'))
 assert.ok(sql.includes("p.currency='USD'"))
 assert.ok(sql.includes("p_target_currency='JPY' then 0 else 2"))
 assert.ok(sql.includes("interval '72 hours'"))
 assert.ok(sql.includes("p.publication_status='published'"))
 assert.ok(sql.includes("price.snapshot is not null"))
 assert.ok(sql.includes("revoke all on function private.resolve_evo_master_price"))
 assert.ok(sql.includes("pricing_snapshot"))
 assert.ok(sql.includes("'pricing',i.pricing_snapshot"))
 assert.ok(sql.includes("v_pricing_snapshot := private.resolve_evo_master_price"))
 assert.ok(sql.includes("'pricing',v_pricing_snapshot"))
})
test('new Store and Vault master prices are entered in USD',async()=>{
 const store=await read('src/app/admin/store/products/actions.ts')
 const bulk=await read('src/app/admin/store/products/bulk-draft-price-actions.ts')
 const vault=await read('src/app/admin/vault/products/actions.ts')
 assert.ok(store.includes("currency !== 'USD'"))
 assert.ok(bulk.includes("currency!=='USD'"))
 assert.ok(vault.includes("baseCurrency !== 'USD'"))
})
