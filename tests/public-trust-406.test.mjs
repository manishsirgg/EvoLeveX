import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8')
test('approved contact and policy routes are wired for publication', () => {
  const policy = read('lib/public-trust-pages.ts')
  assert.ok(policy.includes('Infinity Global Advisory'))
  assert.ok(policy.includes('evolevex@gmail.com'))
  assert.ok(policy.includes('minimumAge: 18'))
  assert.ok(read('components/site/site-footer.tsx').includes('policyLinks.map'))
  assert.ok(!read('components/site/draft-trust-page.tsx').includes('notFound()'))
})
test('registration requires UI self-attestation before signup', () => {
  const source = read('app/auth/register/page.tsx')
  assert.ok(source.indexOf('if (!acceptedTerms)') < source.indexOf('auth.signUp'))
  assert.ok(source.includes('checked={acceptedTerms}'))
})
