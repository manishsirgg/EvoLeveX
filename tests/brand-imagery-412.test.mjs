import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url))
test('approved brand assets are present and use optimized WebP format',()=>{
  for(const [name,maxBytes] of [['evolevex-logo.webp',30000],['evolevex-hero.webp',200000],['evolevex-hero-v2.webp',200000]]){
    const data=read('public/brand/'+name)
    assert.equal(data.toString('ascii',0,4),'RIFF')
    assert.equal(data.toString('ascii',8,12),'WEBP')
    assert.ok(data.length<maxBytes)
  }
})
test('hero and global brand links reference local assets',()=>{
  const home=read('src/app/(site)/page.tsx').toString()
  assert.ok(home.includes('src="/brand/evolevex-hero-v2.webp"'))
  assert.ok(home.includes('sizes="(max-width: 760px)'))
  for(const path of ['src/components/site/site-header.tsx','src/components/site/site-footer.tsx']){
    const source=read(path).toString()
    assert.ok(source.includes('src="/brand/evolevex-logo.webp"'))
    assert.ok(source.includes('href="/"'))
  }
})
