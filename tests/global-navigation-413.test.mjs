import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isModulePath } from '../src/components/site/navigation-state.ts'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('module navigation matches exact routes and descendants only',()=>{
 for(const href of ['/daily','/tv','/circle','/vault','/store']){
  assert.equal(isModulePath(href,href),true)
  assert.equal(isModulePath(href+'/item',href),true)
  assert.equal(isModulePath(href+'-other',href),false)
  assert.equal(isModulePath('/',href),false)
 }
})
test('global navigation retains semantic current states and keyboard recovery',()=>{
 const mobile=read('components/site/mobile-navigation.tsx')
 const desktop=read('components/site/desktop-navigation.tsx')
 for(const source of [mobile,desktop]) assert.ok(source.includes('aria-current='))
 assert.ok(mobile.includes('triggerRef.current?.focus()'))
 assert.ok(mobile.includes('hidden={!isOpen}'))
 assert.ok(mobile.includes('removeEventListener'))
 assert.ok(read('app/(site)/layout.tsx').includes('href="#site-content"'))
 assert.ok(read('app/globals.css').includes('.site-mobile-panel[hidden]'))
})
