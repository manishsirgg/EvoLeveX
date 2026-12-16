import test from 'node:test'
import assert from 'node:assert/strict'
import {renderNewsletter,defaultDesign} from '../src/lib/newsletter-design.ts'
test('premium renderer retains delivery footer marker and module-specific links',()=>{
 const html=renderNewsletter('Issue 001',{...defaultDesign,blocks:[{id:'a',kind:'vault',text:'Aligned',url:'https://www.evolevex.com/vault/aligned',image:'https://www.evolevex.com/cover.jpg',align:'left'}]})
 assert.match(html,/evolevex-social-logo\.png/)
 assert.match(html,/EVO VAULT/)
 assert.match(html,/Explore resource/)
 assert.match(html,/max-width:260px/)
 assert.match(html,/Preview only — unsubscribe link added by delivery integration\./)
 assert.doesNotMatch(html,/[{}]/)
})

test('content card title respects selected font size',()=>{const html=renderNewsletter('Test',{...defaultDesign,blocks:[{id:'a',kind:'article',text:'Article',url:'',image:'',align:'left',fontSize:28}]});assert.match(html,/margin:12px 0;font-size:28px;line-height:1.4/);})
