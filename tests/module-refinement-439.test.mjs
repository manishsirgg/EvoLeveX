import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('all five public libraries use dedicated artwork and retain cross-module discovery',()=>{
 for(const m of ['daily','tv','circle','vault','store']){
 const page=read('app/(site)/'+m+'/page.tsx')
 assert.ok(page.includes('experience-module-library'))
 assert.ok(page.includes('<ModuleArt module="'+m+'"/>'))
 assert.ok(page.includes('<EcosystemDiscovery current="'+m+'"/>'))
 assert.ok(readFileSync(new URL('../public/brand/discovery/'+m+'.svg',import.meta.url),'utf8').startsWith('<svg'))
 }
})
test('responsive library style is scoped to available content width',()=>{
 const css=read('app/globals.css')
 assert.ok(css.includes('.experience-module-library { container-type:inline-size'))
 assert.ok(css.includes('@container (max-width:520px)'))
 assert.ok(css.includes('@container (max-width:1000px)'))
})
