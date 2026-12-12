import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('editorial commerce uses public catalog loaders and safe product links',()=>{
 const commerce=read('components/site/editorial-commerce.tsx')
 for(const part of ['getPublicVaultCatalog()','getPublicStoreCatalog(currency,undefined,3)','resolveStorefrontPrice','p.kind===\'course\'','Wear your standards.','Go beyond inspiration.'])assert.ok(commerce.includes(part),part)
 assert.doesNotMatch(commerce,/createServiceRoleClient|\.insert\(|\.update\(/)
 assert.ok(read('components/site/editorial-discovery-sidebar.tsx').includes('<EditorialCommerce/>'))
})
test('formatting preserves article block placement and moves video actions above description',()=>{
 const mag=read('components/daily/magazine-article.tsx'),tv=read('app/(site)/tv/[slug]/page.tsx'),format=read('components/site/editorial-formatted-text.tsx')
 assert.ok(mag.includes('splitEditorialParagraphs(article.content)'))
 assert.ok(mag.includes('slot(index + 1)'))
 assert.ok(mag.includes('<EditorialParagraph text={paragraph}/>'))
 assert.ok(tv.indexOf('<VideoShare')<tv.indexOf('<EditorialFormattedText'))
 assert.doesNotMatch(format,/dangerouslySetInnerHTML/)
})
