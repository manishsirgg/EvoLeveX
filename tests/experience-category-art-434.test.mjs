import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
test('image-led discovery uses existing public content and safe fallbacks',()=>{
 const home=readFileSync(new URL('../src/app/(site)/page.tsx',import.meta.url),'utf8')
 for(const token of ['experience-category-card','article?.featured_image_url','experience-category-symbol','latestVideo.thumbnailUrl','vault.products[0].coverImageUrl','experience-rail-art'])assert.ok(home.includes(token),token)
 const css=readFileSync(new URL('../src/app/globals.css',import.meta.url),'utf8')
 assert.ok(css.includes('grid-template-columns:repeat(2,minmax(0,1fr))'))
})
