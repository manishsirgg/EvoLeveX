import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('home uses bounded public discovery and independent section failures',()=>{
 const home=read('app/(site)/page.tsx')
 for(const call of ['getDailyLandingData(undefined, 1, 4)','getTvLandingData(undefined, 1, 4)','getPublicCircleDiscussions(1, undefined, 3)','getPublicVaultCatalog(4)','getPublicStoreCatalog(await getCurrencyPreference(), undefined, 4)']) assert.ok(home.includes(call))
 assert.ok(home.includes("export const dynamic = 'force-dynamic'"))
 assert.ok(home.includes('catch { return null }'))
 assert.ok(home.includes('article.id !== featured?.id'))
 assert.ok(!home.includes('createServiceRoleClient'))
})
test('home feeds retain public filters and default catalog behavior',()=>{
 assert.ok(read('lib/daily.ts').includes(".eq('status', 'published')"))
 assert.ok(read('lib/tv.ts').includes('.or(publicAt(now))'))
 assert.ok(read('lib/circle.ts').includes(".eq('status', 'published')"))
 assert.ok(read('lib/vault.ts').includes(".eq('is_active', true)"))
 assert.ok(read('lib/storefront.ts').includes(".eq('publication_status', 'published').eq('is_active', true)"))
})
