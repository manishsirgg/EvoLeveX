import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { vaultPurchasesEnabled, donationsEnabled } from '../src/lib/launch-commerce.ts'
const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8')
test('vault purchase switch defaults off and requires explicit true', () => {
  const previous = process.env.EVO_VAULT_PURCHASES_ENABLED
  try {
    for (const value of [undefined, '', 'false', 'TRUE', '1', 'true']) {
      if (value === undefined) delete process.env.EVO_VAULT_PURCHASES_ENABLED
      else process.env.EVO_VAULT_PURCHASES_ENABLED = value
      assert.equal(vaultPurchasesEnabled(), value === 'true')
    }
  } finally {
    if (previous === undefined) delete process.env.EVO_VAULT_PURCHASES_ENABLED
    else process.env.EVO_VAULT_PURCHASES_ENABLED = previous
  }
})
test('purchase initiation endpoints gate before order or payment mutation', () => {
  for (const [path, rpc] of [['app/api/vault/orders/route.ts','create_server_vault_order'], ['app/api/payments/razorpay/orders/route.ts','reserve_server_vault_payment_with_billing']]) {
    const source = read(path)
    const gate = source.indexOf('if (!vaultPurchasesEnabled())')
    assert.ok(gate >= 0 && gate < source.indexOf("service.rpc('" + rpc + "'"))
    assert.ok(source.includes("currently unavailable' }, 503)"))
  }
})
test('existing owner access survives purchase pause and footer mounts donation form only after independent release approval', () => {
  assert.ok(read('app/(site)/vault/[slug]/page.tsx').includes('(isOwned || vaultPurchasesEnabled())'))
  assert.ok(read('components/site/site-footer.tsx').includes('{donationsEnabled() ? <DonationButton /> : null}'))
  assert.ok(!read('app/api/payments/razorpay/verify/route.ts').includes('vaultPurchasesEnabled'))
})

test('donation release switch defaults off and requires explicit true', () => {
 const previous=process.env.EVO_DONATIONS_ENABLED
 try {
  for(const value of [undefined,'','false','TRUE','1','true']) {
   if(value===undefined) delete process.env.EVO_DONATIONS_ENABLED
   else process.env.EVO_DONATIONS_ENABLED=value
   assert.equal(donationsEnabled(),value==='true')
  }
 } finally {
  if(previous===undefined) delete process.env.EVO_DONATIONS_ENABLED
  else process.env.EVO_DONATIONS_ENABLED=previous
 }
})
