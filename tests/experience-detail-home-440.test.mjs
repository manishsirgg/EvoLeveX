import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('all five home feeds share the premium card treatment',()=>{
 const home=read('app/(site)/page.tsx')
 assert.ok(home.includes('home-feed-section experience-feed'))
 for(const m of ['daily','tv','circle','vault','store'])assert.ok(home.includes('id="home-'+m+'"'))
 assert.ok(home.includes('/brand/discovery/${icon}.svg'))
 const css=read('app/globals.css')
 assert.ok(css.includes('.experience-home .experience-feed'))
 assert.ok(css.includes('@container (max-width:520px)'))
})
test('public detail pages use shared styling without altering preview or commerce gates',()=>{
 for(const p of ['tv/[slug]','circle/discussion/[slug]','vault/[slug]','store/[slug]','circle/topic/[slug]','tv/series/[slug]'])assert.ok(read('app/(site)/'+p+'/page.tsx').includes('experience-detail'))
 assert.ok(read('components/daily/magazine-article.tsx').includes("sidebar&&!preview?' editorial-detail-layout experience-detail'"))
 assert.ok(read('app/(site)/vault/[slug]/page.tsx').includes('(isOwned || vaultPurchasesEnabled())'))
 assert.ok(read('app/(site)/store/[slug]/page.tsx').includes('<StorefrontVariantSelector'))
})
