import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('desktop density respects browser text preference and excludes touch/mobile',()=>{
 const css=read('src/app/globals.css').split('/* Compact desktop density:')[1]
 assert.ok(css)
 const mediaStart=css.indexOf('@media (min-width: 1024px) and (pointer: fine)')
 const mediaEnd=css.indexOf('\n}',mediaStart)
 assert.notEqual(mediaStart,-1)
 assert.notEqual(mediaEnd,-1)
 const desktopDensity=css.slice(mediaStart,mediaEnd+2)
 assert.match(desktopDensity,/@media \(min-width: 1024px\) and \(pointer: fine\)/)
 assert.match(desktopDensity,/html \{ font-size: 87\.5%; \}/)
 assert.doesNotMatch(desktopDensity,/\bzoom\s*:|transform\s*:\s*scale/)
 for(const scope of ['premium-home','editorial-library','circle-community','commerce-library','member-premium','admin-premium'])assert.ok(css.includes(scope))
 assert.match(read('src/app/admin/layout.tsx'),/admin-shell/)
})
