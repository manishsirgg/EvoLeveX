import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {splitCrossRecommendations} from '../src/lib/editorial-cross-ranking.ts'
const entry=(id,categoryId,date='2026-12-12T12:00:00Z')=>({id,title:id,slug:id,image:null,date,categoryId})
test('related cross content is category matched, bounded and disjoint from suggestions',()=>{
 const entries=[entry('a','x'),entry('a','x'),entry('b','x'),entry('c','x'),entry('d','x'),entry('e','y'),entry('f','z')]
 const result=splitCrossRecommendations(entries,'x')
 assert.deepEqual(result.related.map(x=>x.id),['a','b','c'])
 assert.deepEqual(result.suggested.map(x=>x.id),['d','e','f'])
 assert.equal(splitCrossRecommendations(entries,null).related.length,0)
 assert.equal(splitCrossRecommendations([entry('a','x')],'x').suggested.length,0)
})
test('cross recommendations respect public publication boundaries',()=>{
 const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
 const query=read('lib/editorial-cross-discovery.ts')
 assert.ok(query.includes(".eq('status','published').not('published_at','is',null).lte('published_at',now)"))
 assert.ok(query.includes(".eq('active',true).or("))
 assert.ok(query.includes(".eq('category_id',categoryId)"))
 const article=read('app/(site)/daily/[slug]/page.tsx'),video=read('app/(site)/tv/[slug]/page.tsx')
 assert.ok(article.includes("getCrossEditorialDiscovery('tv',article.category_id)"))
 assert.ok(video.includes("getCrossEditorialDiscovery('daily',video.category?.id??null)"))
 assert.ok(article.includes('suggested={cross.suggested.map'))
 assert.ok(video.includes('suggested={cross.suggested}'))
 assert.ok(video.indexOf('<VideoPlayer')<video.indexOf('<EditorialCrossSection'))
 assert.ok(read('components/daily/magazine-article.tsx').includes('!preview && crossContent'))
})
