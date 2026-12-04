import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('home adapts actual published feed counts and uses genuine links',()=>{
 const home=read('app/(site)/page.tsx')
 const css=read('app/globals.css')
 assert.ok(home.includes('latestArticles.length'))
 assert.ok(home.includes('home-editorial-with-more'))
 assert.ok(home.includes('home-vault-adaptive count-'))
 assert.ok(css.includes('.home-vault-adaptive.count-1 .home-resource'))
 assert.ok(home.includes('socialLinks[0].href'))
 assert.ok(home.includes('Our merchandise collection is being prepared'))
 assert.ok(home.includes('product.coverImageUrl'))
 assert.ok(!home.includes('Buy Now'))
 assert.ok(home.includes('home-circle-invite'))
 assert.ok(home.includes('home-discipline-discovery'))
})
