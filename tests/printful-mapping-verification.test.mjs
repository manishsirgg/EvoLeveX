import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildMappingEvidence } from '../src/lib/printful/mapping-verification.ts'
const row = {syncId: 123, catalogId: 456, sku: 'shirt-S', synced: true}
const detail = variants => ({id: 12, variants})
test('verified IDs and normalized SKU', () => assert.deepEqual(buildMappingEvidence(detail([row]),12),[{sync_variant_id:'123',catalog_variant_id:'456',sku:'SHIRT-S'}]))
test('reject wrong product, empty and oversized evidence', () => {
  assert.equal(buildMappingEvidence(detail([row]),13),null)
  assert.equal(buildMappingEvidence(detail([]),12),null)
  assert.equal(buildMappingEvidence(detail(Array(101).fill(row)),12),null)
})
test('reject missing or unsynced identifiers and truncated SKU', () => {
  for (const patch of [{synced:false},{catalogId:null},{syncId:0},{sku:null},{sku:'A'.repeat(64)},{sku:'a b'}]) assert.equal(buildMappingEvidence(detail([{...row,...patch}]),12),null)
})
test('reject duplicate IDs or normalized SKU', () => {
  assert.equal(buildMappingEvidence(detail([row,{...row,sku:'shirt-M'}]),12),null)
  assert.equal(buildMappingEvidence(detail([row,{...row,syncId:124,sku:'SHIRT-S'}]),12),null)
})
test('SQL limits writes to mappings, server-only RPC and inactive drafts', () => {
  const sql=readFileSync(new URL('../supabase/manual/493_printful_mapping_verification.sql',import.meta.url),'utf8')
  assert.match(sql,/FROM PUBLIC,anon,authenticated,service_role/)
  assert.match(sql,/TO service_role/)
  assert.match(sql,/publication_status='draft' AND NOT p.is_active FOR UPDATE/)
  assert.match(sql,/matched<>expected/)
  assert.doesNotMatch(sql,/UPDATE public\./)
})
