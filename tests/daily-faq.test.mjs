import test from 'node:test'
import assert from 'node:assert/strict'
import { validateFaqItems, readFaqItems, isFaqMetadata } from '../src/lib/daily-faq.ts'

test('FAQ validation accepts well-formed questions and answers',()=>{
 const input=[{question:'Why does rejection hurt?',answer:'It can threaten our expectations and self-image.'},{question:'How can I move on?',answer:'Respect the decision and rebuild your routines.'}]
 const result=validateFaqItems(input)
 assert.equal(result.error,undefined)
 assert.deepEqual(result.items,input)
 assert.ok(isFaqMetadata({kind:'faq',faq_items:input}))
 assert.deepEqual(readFaqItems({kind:'faq',faq_items:input}),input)
})
test('FAQ validation blocks empty fields, duplicates and excessive entries',()=>{
 assert.match(validateFaqItems([{question:'',answer:'A'}]).error,/Complete/)
 assert.match(validateFaqItems([{question:'Question?',answer:'A'},{question:'question?',answer:'B'}]).error,/duplicate/)
 assert.match(validateFaqItems(Array.from({length:13},(_,i)=>({question:'Q'+i,answer:'A'}))).error,/12/)
 assert.deepEqual(readFaqItems({variant:'wide'}),[])
})
