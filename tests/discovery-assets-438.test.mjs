import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
test('all eight discipline assets and four module fallbacks are local and self contained',()=>{
 for(const slug of ['psychology','dating-relationships','discipline-focus','body-performance','style-grooming','social-dynamics','wealth-finance','life-strategy','circle','store','tv','vault']){
 const asset=readFileSync(new URL('../public/brand/discovery/'+slug+'.svg',import.meta.url),'utf8')
 assert.ok(asset.startsWith('<svg'))
 assert.ok(asset.includes('viewBox="0 0 512 256"'))
 assert.ok(asset.length<12000)
 assert.doesNotMatch(asset,/<script|<image|href=/i)
 }
})
