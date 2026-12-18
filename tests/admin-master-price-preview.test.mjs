import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8')
test('shared currency preview uses authorized trusted FX conversion',async()=>{
 const action=await read('src/app/admin/pricing/preview-actions.ts')
 assert.match(action,/await requireAdmin\(\)/)
 assert.match(action,/convertMoney\(\{amount, baseCurrency: 'USD'/)
 for(const path of ['src/app/admin/store/products/product-variant-price-manager.tsx','src/app/admin/vault/products/product-editor.tsx'])assert.match(await read(path),/<CurrencyPreview amount=/)
})
