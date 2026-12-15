import test from 'node:test'
import assert from 'node:assert/strict'
import {parseDesign,renderNewsletter,defaultDesign} from '../src/lib/newsletter-design.ts'
const block={id:'a',kind:'text',text:'Example',url:'',image:'',align:'left'}
test('legacy designs remain readable and formatting is preserved',()=>{
 const legacy=parseDesign({...defaultDesign,blocks:[block]})
 assert.ok(legacy)
 const styled=parseDesign({...defaultDesign,blocks:[{...block,bold:true,italic:true,underline:true,fontSize:24}]})
 assert.ok(styled)
 assert.match(renderNewsletter('Example',styled),/font-weight:bold;font-style:italic;text-decoration:underline;font-size:24px/)
})
test('invalid style fields are rejected',()=>{
 assert.equal(parseDesign({...defaultDesign,blocks:[{...block,bold:'yes'}]}),null)
 assert.equal(parseDesign({...defaultDesign,blocks:[{...block,fontSize:999}]}),null)
})
