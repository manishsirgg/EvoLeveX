import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
test('detail prose fills its media column while preserving responsive layout',()=>{
 const css=readFileSync(new URL('../src/app/globals.css',import.meta.url),'utf8')
 for(const selector of ['.magazine-body','.tv-description','.article-deck']){
  const escaped=selector.replace('.','\\.')
  const rules=[...css.matchAll(new RegExp('\\.editorial-detail-layout '+escaped+' \\{([^}]+)\\}','g'))]
  assert.ok(rules.some(r=>r[1].includes('width:100%')&&r[1].includes('max-width:none')),selector)
 }
 assert.ok(css.includes('max-width:94rem; grid-template-columns:minmax(0,1fr) minmax(17rem,22rem)'))
 assert.ok(css.includes('text-align:start'))
 assert.ok(css.includes('@media(max-width:1023px)'))
})
