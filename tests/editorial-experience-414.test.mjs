import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('editorial libraries adapt counts and preserve public loaders',()=>{
 const daily=read('app/(site)/daily/page.tsx')
 const tv=read('app/(site)/tv/page.tsx')
 assert.ok(daily.includes('getDailyLandingData(categorySlug, page)'))
 assert.ok(tv.includes('getTvLandingData(requestedCategory, page)'))
 assert.ok(daily.includes('Math.min(articles.length, 3)'))
 assert.ok(tv.includes('Math.min(data.videos.length, 3)'))
 assert.ok(tv.includes('page === 1 && !data.activeCategory && data.featuredVideo'))
 assert.ok(tv.includes('aria-current='))
 assert.ok(tv.includes('socialLinks[0].href'))
 assert.ok(daily.includes('!hasError && featuredArticle'))
 assert.ok(read('app/globals.css').includes('.library-adaptive-grid.count-1'))
})
