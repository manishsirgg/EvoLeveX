import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = p => readFileSync(new URL('../'+p, import.meta.url),'utf8')
const sql = read('supabase/manual/408_vault_payment_authority.sql')
const route = read('src/app/api/payments/razorpay/verify/route.ts')
test('confirmation is backend-only and legacy browser authority revoked',()=>{
  assert.match(sql,/revoke all on function public\.confirm_razorpay_payment\(uuid,text,text\) from public, anon, authenticated, service_role/)
  assert.match(sql,/revoke all on function public\.confirm_verified_vault_payment[^;]+from public, anon, authenticated/)
  assert.match(sql,/grant execute on function public\.confirm_verified_vault_payment[^;]+to service_role/)
  assert.match(sql,/owned_order\.user_id = v_user_id/)
  assert.match(sql,/p_provider_amount::numeric/)
  assert.match(sql,/perform public\.fulfill_confirmed_evo_vault_order/)
})
test('verified provider evidence precedes privileged confirmation',()=>{
  const call=route.indexOf("service.rpc('confirm_verified_vault_payment'")
  assert.ok(call>route.indexOf('validateCanonicalRazorpayPayment(canonical'))
  assert.ok(route.indexOf('await supabase.auth.getUser()')<call)
  assert.match(route,/p_user_id: user\.id/)
  assert.match(route,/p_provider_amount: canonical\.amount/)
  assert.match(route,/p_provider_currency: canonical\.currency/)
  assert.doesNotMatch(route,/supabase\.rpc\('confirm_razorpay_payment'/)
  assert.match(route,/service\.rpc\('recover_expired_captured_razorpay_payment'/)
})
