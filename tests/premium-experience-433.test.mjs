import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('premium experience keeps genuine data and adds app navigation',()=>{
 const home=read('app/(site)/page.tsx'),tabs=read('components/site/mobile-tab-bar.tsx')
 for(const token of ['experience-lead-grid','experience-quick-rail','experience-briefing','latestVideo','home-discipline-discovery'])assert.ok(home.includes(token))
 assert.ok(home.indexOf('home-discipline-discovery')<home.indexOf('<FeedSection id="home-daily"'))
 assert.ok(tabs.includes("path==='/store/checkout'"))
 assert.ok(tabs.includes('aria-current='))
 assert.ok(read('app/layout.tsx').includes('Barlow_Condensed'))
 assert.ok(read('app/(site)/layout.tsx').includes('<MobileTabBar />'))
})
