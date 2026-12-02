import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../src/app/dev/test-vault-order/page.tsx', import.meta.url), 'utf8')

test('Vault diagnostic page denies deployed environments before loading checkout data', () => {
  const guard = source.indexOf("if (process.env.NODE_ENV !== 'development' || process.env.VERCEL) notFound()")
  const load = source.indexOf('await getCurrencyPreference()')
  assert.ok(guard >= 0 && load > guard)
  assert.match(source, /dynamic = 'force-dynamic'/)
  assert.match(source, /robots: \{ index: false, follow: false \}/)
})
