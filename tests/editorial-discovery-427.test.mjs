import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('detail discovery excludes current and unpublished content',()=>{
 const daily=read('lib/daily.ts').split('export async function getDailyDetailDiscovery')[1],tv=read('lib/tv.ts').split('export async function getTvDetailDiscovery')[1]
 assert.ok(daily.includes(".eq('status','published')"))
 assert.ok(daily.includes(".neq('id',articleId)"))
 assert.ok(daily.includes(".lte('published_at'"))
 assert.ok(tv.includes(".eq('active',true).or(publicAt(now)).neq('id',videoId)"))
 assert.ok(tv.includes('sort(latestFirst).slice(0,5)'))
})
test('detail pages render accessible sidebar and related video section below player',()=>{
 const daily=read('app/(site)/daily/[slug]/page.tsx'),tv=read('app/(site)/tv/[slug]/page.tsx'),mag=read('components/daily/magazine-article.tsx'),sidebar=read('components/site/editorial-discovery-sidebar.tsx')
 assert.ok(daily.includes('getDailyDetailDiscovery(article.id)'))
 assert.ok(tv.includes('getTvDetailDiscovery(video.id)'))
 assert.ok(tv.indexOf('<VideoPlayer')<tv.indexOf('<RelatedVideos'))
 assert.ok(mag.includes('!preview&&sidebar'))
 assert.ok(sidebar.includes('encodeURIComponent(c.slug)'))
 assert.ok(sidebar.includes('<aside'))
 assert.ok(read('app/globals.css').includes('.editorial-detail-layout .magazine-image-wide'))
})
