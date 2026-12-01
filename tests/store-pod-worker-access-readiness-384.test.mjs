import test from 'node:test'
import assert from 'node:assert/strict'
import {
 inspectPodWorkerAccess,POD_REQUIRED_ROLES,POD_PRIVATE_TABLES,POD_REQUIRED_GUARDS,
} from '../src/lib/printful/pod-worker-access-readiness.ts'

const records=[
 ...POD_REQUIRED_ROLES.map(name=>({kind:'role',name,safe:true})),
 ...POD_PRIVATE_TABLES.map(name=>({kind:'table',name,safe:true})),
 ...POD_REQUIRED_GUARDS.map(name=>({kind:'trigger',name,safe:true})),
]
const roles=['anon','authenticated','service_role']
 .map(role_name=>({role_name,quote_insert:false,line_insert:false,nonce_insert:false}))
const inspect=(first,second=roles)=>
 inspectPodWorkerAccess(async(sql,params)=>{
  assert.match(sql,/SELECT|FROM/)
  if(params.length)return {rows:first}
  return {rows:second}
 })
test('POD preflight requires all guards, both login roles and protected tables',async()=>{
 const result=await inspect(records)
 assert.equal(result.ready,true)
 assert.equal(result.publicAppRolesDenied,true)
 assert.equal(result.reasons.length,0)
 for(const deleted of POD_REQUIRED_GUARDS){
  const check=await inspect(records.filter(x=>x.name!==deleted))
  assert.equal(check.ready,false)
  assert.ok(check.reasons.some(x=>x.includes(deleted)))
 }
})
test('missing dedicated worker identities fail closed',async()=>{
 const result=await inspect(records.filter(x=>x.kind!=='role'))
 assert.equal(result.ready,false)
 assert.ok(result.reasons.some(x=>x.includes('evo_store_pod_quote_writer')))
 assert.ok(result.reasons.some(x=>x.includes('evo_store_pod_quote_reader')))
})
test('RLS missing, a public app INSERT grant or incomplete role inventory denies readiness',async()=>{
 assert.equal((await inspect(records.map(x=>x.name==='evo_store_pod_quote_lines'
  ?{...x,safe:false}:x))).ready,false)
 assert.equal((await inspect(records,[...roles.slice(0,2),
  {...roles[2],nonce_insert:true}])).ready,false)
 assert.equal((await inspect(records,roles.slice(0,2))).ready,false)
})
test('ambiguous duplicate rows cannot satisfy audit',async()=>{
 await assert.rejects(inspect([...records,records[0]]),/POD_AUDIT_DUPLICATE_RECORD/)
})
