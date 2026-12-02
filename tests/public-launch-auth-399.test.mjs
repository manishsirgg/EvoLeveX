import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../src/app/auth/' + path, import.meta.url), 'utf8')

test('registration and resend lock before network calls and release in finally', () => {
  const source = read('register/page.tsx')
  assert.match(source, /submittingRef\.current = true[\s\S]*?auth\.signUp/)
  assert.match(source, /finally \{\s*submittingRef\.current = false/)
  assert.match(source, /if \(resendingRef\.current \|\| !confirmationEmail\) return/)
  assert.match(source, /resendingRef\.current = true[\s\S]*?auth\.resend/)
  assert.match(source, /finally \{\s*resendingRef\.current = false/)
})
test('auth entry pages provide a home link and error page provides recovery paths', () => {
  for (const path of ['register/page.tsx', 'login/page.tsx', 'forgot-password/page.tsx']) {
    assert.match(read(path), /<Link href="\/"[^>]*aria-label="EvoLeveX home"/)
  }
  for (const path of ['/auth/login', '/auth/forgot-password', '/auth/register']) {
    assert.ok(read('error/page.tsx').includes('href="' + path + '"'))
  }
})
test('successful password update distinguishes a failed sign-out', () => {
  const source = read('reset-password/reset-password-form.tsx')
  assert.match(source, /setSignOutWarning\(Boolean\(signOutError\)\)/)
  assert.match(source, /catch \{\s*setSignOutWarning\(true\)/)
  assert.match(source, /signOutWarning \? "\/account\/security" : "\/auth\/login"/)
})
