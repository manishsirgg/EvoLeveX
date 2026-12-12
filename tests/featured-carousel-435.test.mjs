import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('carousel uses public content and keeps brand intro with manual controls',()=>{
 const home=read('app/(site)/page.tsx'),carousel=read('components/site/featured-carousel.tsx')
 for(const token of ['<FeaturedCarousel slides={slides}','if(featured?.featured_image_url)','if(latestVideo?.thumbnailUrl)','if(slides.length>=3)break'])assert.ok(home.includes(token))
 assert.ok(carousel.includes('slides.length+1'))
 assert.ok(carousel.includes('Previous featured item'))
 assert.ok(carousel.includes('Next featured item'))
 assert.ok(carousel.includes('count>1'))
 assert.doesNotMatch(carousel,/setInterval|setTimeout/)
})
