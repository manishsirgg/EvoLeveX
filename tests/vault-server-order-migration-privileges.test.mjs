import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('fresh unified pricing migration makes the explicit-user Vault RPC server-only', async () => {
  const sql = await readFile(new URL('../supabase/migrations/20261218030200_unified_usd_master_pricing.sql', import.meta.url), 'utf8')
  const functionStart = sql.lastIndexOf('CREATE OR REPLACE FUNCTION public.create_server_vault_order(')
  assert.ok(functionStart >= 0)
  const definitionAndAcl = sql.slice(functionStart)
  const signature = String.raw`public\.create_server_vault_order\(uuid\s*,\s*text\s*,\s*uuid\)`
  assert.match(definitionAndAcl, /SECURITY DEFINER/i)
  const revoke = new RegExp(String.raw`REVOKE ALL ON FUNCTION ${signature} FROM PUBLIC\s*,\s*anon\s*,\s*authenticated\s*,\s*service_role;`, 'i')
  const grant = new RegExp(String.raw`GRANT EXECUTE ON FUNCTION ${signature} TO service_role;`, 'i')
  assert.match(definitionAndAcl, revoke)
  assert.match(definitionAndAcl, grant)
  assert.ok(definitionAndAcl.search(revoke) < definitionAndAcl.search(grant))
  assert.doesNotMatch(definitionAndAcl, new RegExp(String.raw`GRANT [^;]* ON FUNCTION ${signature} TO [^;]*\b(?:public|anon|authenticated)\b`, 'i'))
})
