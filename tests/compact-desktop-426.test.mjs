import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('desktop density respects browser text preference and excludes touch/mobile',()=>{
 const css=read('src/app/globals.css').split('/* Compact desktop density:')[1]
 assert.ok(css)
 assert.match(css,/@media \(min-width: 1024px\) and \(pointer: fine\)/)
 assert.match(css,/html \{ font-size: 87\.5%; \}/)
 assert.doesNotMatch(css,/\bzoom\s*:|transform\s*:\s*scale/)
 for(const scope of ['premium-home','editorial-library','circle-community','commerce-library','member-premium','admin-premium'])assert.ok(css.includes(scope))
 assert.match(read('src/app/admin/layout.tsx'),/admin-shell/)
})
