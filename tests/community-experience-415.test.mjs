import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('community prioritizes real published discussions and retains topic discovery',()=>{
 const home=read('app/(site)/circle/page.tsx')
 assert.ok(home.includes('getPublicCircleDiscussions(page)'))
 assert.ok(home.includes('getActiveCircleTopics()'))
 assert.ok(home.indexOf('<section className="circle-discussions"')<home.indexOf('<section className="circle-topics"'))
 assert.ok(home.includes('href={startHref}'))
 assert.ok(home.includes('Community guidelines'))
 assert.ok(home.includes('CirclePagination'))
 assert.ok(read('lib/circle.ts').includes(".eq('status', 'published')"))
})
test('community discussion controls and member-only publishing stay intact',()=>{
 const detail=read('app/(site)/circle/discussion/[slug]/page.tsx')
 for(const name of ['CircleLikeControl','CircleDiscussionBookmark','CircleReportControl','CircleReplyComposer','CircleDiscussionShare']) assert.ok(detail.includes(name))
 assert.ok(detail.includes('discussion.locked ?'))
 assert.ok(read('app/(site)/circle/new/page.tsx').includes("if (!data.user) redirect("))
 assert.ok(read('app/globals.css').includes('.circle-community-layout'))
})
