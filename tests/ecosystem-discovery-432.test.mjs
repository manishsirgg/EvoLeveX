import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('all browsing surfaces connect to other modules without interrupting checkout',()=>{
 for(const [module,path] of [['daily','daily/page.tsx'],['tv','tv/page.tsx'],['tv','tv/series/[slug]/page.tsx'],['circle','circle/page.tsx'],['circle','circle/topic/[slug]/page.tsx'],['circle','circle/discussion/[slug]/page.tsx'],['vault','vault/page.tsx'],['vault','vault/[slug]/page.tsx'],['store','store/page.tsx'],['store','store/[slug]/page.tsx']])assert.ok(read('app/(site)/'+path).includes('<EcosystemDiscovery current="'+module+'"/>'),path)
 assert.ok(read('components/site/editorial-discovery-sidebar.tsx').includes('<CircleDiscovery/>'))
 for(const path of ['store/cart/page.tsx','store/checkout/page.tsx','circle/new/page.tsx'])assert.doesNotMatch(read('app/(site)/'+path),/EcosystemDiscovery/)
})
test('discovery uses public loaders, excludes current module and bounds items',()=>{
 const s=read('components/site/ecosystem-discovery.tsx')
 for(const part of ['getPublicCircleDiscussions(1,undefined,4)','getActiveCircleTopics()','topics.topics.slice(0,8)','getCrossEditorialDiscovery(target,null)','current!==\'daily\'','current!==\'tv\'','current!==\'circle\''])assert.ok(s.includes(part),part)
 assert.doesNotMatch(s,/createServiceRoleClient/)
})
