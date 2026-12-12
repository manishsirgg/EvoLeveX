import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeSearch,literalSearchPattern,searchModule} from '../src/lib/public-search-query.ts'
import {readFileSync} from 'node:fs'
test('search input bounded and wildcard characters literal',()=>{
 assert.equal(normalizeSearch('  a   b  '),'a b')
 assert.equal(normalizeSearch(['a']),'')
 assert.equal(normalizeSearch('a'.repeat(100)).length,80)
 assert.equal(literalSearchPattern('%_'),'%\\%\\_%')
 assert.equal(searchModule('unknown'),'all')
})
test('public search explicitly filters visibility and limits queries',()=>{
 const s=readFileSync(new URL('../src/lib/public-search.ts',import.meta.url),'utf8')
 for(const x of [".eq('status','published')",".eq('active',true)",".eq('publication_status','published')",".lte('published_at',now)",".ilike('title',pattern)",".limit(limit+1)"])assert.ok(s.includes(x))
 assert.doesNotMatch(s,/createServiceRoleClient/)
})
