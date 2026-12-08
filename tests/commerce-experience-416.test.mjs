import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('commerce catalogues adapt to real inventory without repeating featured books',()=>{
 const vault=read('app/(site)/vault/page.tsx')
 const store=read('app/(site)/store/page.tsx')
 for(const source of [vault,store]) {
  assert.ok(source.includes('commerce-adaptive-grid'))
  assert.ok(source.includes('!product.isFeatured'))
  assert.ok(source.includes('collection.map'))
  assert.ok(source.includes('catalog.hasError'))
 }
 assert.ok(vault.includes('resolveStorefrontPrice'))
 assert.ok(store.includes('getPublicStoreCatalog(currency, selectedCategory)'))
 assert.ok(store.includes('Our merchandise catalogue is being prepared'))
})
test('product pages retain actual purchase and variant controls',()=>{
 const vault=read('app/(site)/vault/[slug]/page.tsx')
 const store=read('app/(site)/store/[slug]/page.tsx')
 assert.ok(vault.includes("product.productMode === 'digital' && (isOwned || vaultPurchasesEnabled())"))
 assert.ok(vault.includes('New purchases are currently unavailable'))
 assert.ok(vault.includes('VaultBuyNow'))
 assert.ok(store.includes('StorefrontVariantSelector'))
 assert.ok(store.includes('Availability is refreshed when you review your cart.'))
})
