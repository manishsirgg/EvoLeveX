import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
const read = p => readFileSync(new URL('../'+p, import.meta.url),'utf8')
const sql=read('supabase/manual/409_vault_checkout_initiation.sql')
const order=read('src/app/api/vault/orders/route.ts')
const provider=read('src/app/api/payments/razorpay/orders/route.ts')
test('checkout initiation is service-only with server-derived identity',()=>{
  for(const [old,name] of [['create_pending_evo_vault_order','create_server_vault_order'],['reserve_razorpay_payment','reserve_server_vault_payment'],['attach_razorpay_order','attach_server_vault_provider_order']]){
    assert.ok(sql.includes('revoke all on function public.'+old))
    assert.ok(sql.includes('grant execute on function public.'+name))
    assert.ok((order+provider).includes("service.rpc('"+(name==='reserve_server_vault_payment'?name+'_with_billing':name)+"'"))
    assert.ok(!(order+provider).includes("supabase.rpc('"+old+"'"))
  }
  assert.equal((sql.match(/v_user_id uuid := p_user_id;/g)||[]).length,3)
  for(const route of [order,provider]){
    assert.ok(route.indexOf('await supabase.auth.getUser()')<route.indexOf('createServiceRoleClient()'))
    assert.ok(route.includes('p_user_id: user.id'))
  }
})
test('only newly created reservation dispatches a provider request; bound retry reuses order',()=>{
  const reuse=provider.indexOf('if (reservation.provider_order_id)')
  const guard=provider.indexOf('if (!reservation.created)')
  const dispatch=provider.indexOf('await createRazorpayOrder(')
  assert.ok(reuse>=0 && guard>reuse && dispatch>guard)
  assert.ok(provider.indexOf('process.env.RAZORPAY_KEY_SECRET')<provider.indexOf("service.rpc('reserve_server_vault_payment_with_billing'"))
  assert.ok(sql.includes('pg_catalog.pg_advisory_xact_lock'))
  assert.ok(sql.includes('v_order.checkout_expires_at, false'))
  assert.ok(sql.includes('v_order.checkout_expires_at, true'))
})
