import test from 'node:test'
import assert from 'node:assert/strict'
import {parseDesign,renderNewsletter,defaultDesign,plainText} from '../src/lib/newsletter-design.ts'
const block={id:'one',kind:'text',text:'<script>alert(1)</script>',url:'',image:'',align:'left'}
test('valid structured design preserves text safely',()=>{
 const d=parseDesign({...defaultDesign,blocks:[block]})
 assert.ok(d)
 assert.match(renderNewsletter('Test',d),/&lt;script&gt;/)
 assert.doesNotMatch(renderNewsletter('Test',d),/<script>/)
 assert.equal(plainText(d),block.text)
})
test('reject unsafe URLs and duplicate identifiers',()=>{
 assert.equal(parseDesign({...defaultDesign,blocks:[{...block,url:'javascript:alert(1)'}]}),null)
 assert.equal(parseDesign({...defaultDesign,blocks:[block,block]}),null)
 assert.equal(parseDesign({...defaultDesign,accent:'red;display:none'}),null)
})
