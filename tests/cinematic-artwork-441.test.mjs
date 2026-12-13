import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
test('cinematic discovery artwork retains local vector fallback',()=>{
 const source=readFileSync(new URL('../src/components/site/discovery-art.tsx',import.meta.url),'utf8')
 assert.ok(source.includes("photographic?'webp':'svg'"))
 assert.ok(source.includes('onError='))
 for(const name of ['psychology','dating-relationships','discipline-focus','body-performance','style-grooming','social-dynamics','wealth-finance','life-strategy','circle','store','tv','vault','daily'])assert.ok(readFileSync(new URL('../public/brand/discovery/'+name+'.svg',import.meta.url),'utf8').startsWith('<svg'))
})
