import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('workspace sidebar reuses canonical module navigation and avoids transaction flows',()=>{
 const s=read('components/site/experience-sidebar.tsx')
 assert.ok(s.includes('ecosystemLinks.map'))
 assert.ok(s.includes('isModulePath(path,l.href.split(\'?\')[0])'))
 for(const path of ['/store/cart','/store/checkout','/circle/new'])assert.ok(s.includes(path))
 assert.ok(s.includes('aria-current='))
 assert.ok(s.includes('aria-expanded='))
 const layout=read('app/(site)/layout.tsx')
 assert.ok(layout.includes('<ExperienceSidebar/>'))
 assert.ok(layout.includes('<MobileTabBar />'))
 assert.ok(layout.includes('href="#site-content"'))
})
