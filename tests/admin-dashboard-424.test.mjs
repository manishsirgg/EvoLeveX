import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('dashboard authorizes before reading exact counts and covers all existing modules',()=>{
 const page=read('src/app/admin/page.tsx'),query=read('src/lib/admin-dashboard.ts')
 assert.ok(page.indexOf('await requireAdmin()')<page.indexOf('await getAdminDashboardCounts()'))
 for(const route of ['/admin/daily','/admin/tv','/admin/circle','/admin/vault','/admin/store','/admin/store/orders','/admin/payments/webhooks'])assert.ok(page.includes(route))
 assert.ok(query.includes("count:'exact',head:true"))
 assert.ok(query.includes("result.error?null:result.count"))
 assert.doesNotMatch(query,/createServiceRoleClient|\.insert\(|\.update\(|\.delete\(/)
 assert.ok(query.includes("order_items!inner(source)"))
 assert.ok(page.includes('storeCustomerPaymentEnabled()'))
})
