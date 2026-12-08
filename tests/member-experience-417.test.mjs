import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8')
test('auth screens share brand assets without changing security flows',()=>{
 for(const path of ['login/page.tsx','register/page.tsx','forgot-password/page.tsx','reset-password/reset-password-form.tsx','error/page.tsx']){
  const source=read('app/auth/'+path)
  assert.ok(source.includes('auth-premium-card'))
  assert.ok(source.includes('/brand/evolevex-logo.webp'))
 }
 assert.ok(read('app/auth/login/page.tsx').includes('getSafeReturnPath()'))
 assert.ok(read('app/auth/register/page.tsx').includes('if (!acceptedTerms)'))
 assert.ok(read('app/auth/reset-password/page.tsx').includes('recoveryUserId !== user.id'))
})
test('member shortcuts and owned library retain authenticated boundaries',()=>{
 const layout=read('app/account/layout.tsx')
 assert.ok(layout.includes("if (!user) redirect('/auth/login')"))
 assert.ok(layout.includes('showAdmin={isAdmin}'))
 const account=read('app/account/page.tsx')
 for(const href of ['/account/library','/account/orders','/account/saved','/account/saved-videos','/account/saved-discussions','/account/security']) assert.ok(account.includes(href))
 const library=read('app/account/library/page.tsx')
 assert.ok(library.includes('getVaultLibrary(supabase, user.id)'))
 assert.ok(library.includes('VaultBookDownload'))
 assert.ok(library.includes('member-library-single'))
})
