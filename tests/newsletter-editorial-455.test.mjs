import test from 'node:test'
import assert from 'node:assert/strict'
import {recommend,editorialPrompts} from '../src/lib/newsletter-editorial.ts'
test('topic matching prefers relevant titles and one item per module',()=>{
 const items=[{id:'1',kind:'article',title:'Fitness',url:'',image:''},{id:'2',kind:'article',title:'Discipline and focus',url:'',image:''},{id:'3',kind:'video',title:'Discipline',url:'',image:''}]
 assert.deepEqual(recommend(items,'Discipline').map(x=>x.id),['2','3'])
})
test('subject suggestions are bounded',()=>assert.ok(editorialPrompts('x'.repeat(1000)).subjects.every(x=>x.length<=180)))
