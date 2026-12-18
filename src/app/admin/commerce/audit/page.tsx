import Link from 'next/link'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {orderReference} from '@/lib/customer-orders'

const checks=[
 ['paid_without_matching_payment','Paid orders without matching payment'],
 ['paid_digital_missing_access','Paid digital items without active access'],
 ['refunded_digital_active_access','Fully refunded digital orders with active access'],
 ['paid_store_missing_snapshot','Paid Store orders without matching charge snapshot'],
 ['active_expired_holds','Expired active Store holds'],
 ['expired_pending_orders','Expired pending orders'],
 ['inventory_invalid','Invalid inventory balances'],
 ['failed_webhooks','Failed payment webhook records'],
] as const
type Counts=Record<(typeof checks)[number][0],number>&{paid_store:number;paid_vault:number;processed_refunds:number;shipments:number;support_requests:number;recent_orders:{id:string;created_at:string;currency:string;total_amount:number|string;payment_status:string}[]}
export default async function CommerceAuditPage(){
 const user=await requireAdmin()
 let audit:Counts|null=null
 try{
  const {data,error}=await createServiceRoleClient().rpc('get_server_commerce_audit',{p_actor:user.id})
  if(!error&&data&&Array.isArray(data.recent_orders))audit=data as Counts
 }catch{}
 return <section className="space-y-6">
  <Link href="/admin" className="text-sm text-amber-300">← Dashboard</Link>
  <h1 className="text-3xl font-semibold">Commerce acceptance audit</h1>
  <p className="text-zinc-400">Live database consistency checks. Zero exceptions do not prove real provider payments, browser usability or fulfilment tests.</p>
  {!audit?<p role="alert" className="text-rose-300">Audit data unavailable. Verify database setup.</p>:<>
   <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{checks.map(([key,label])=><article key={key} className="rounded-lg border border-white/10 p-4"><h2 className="text-sm text-zinc-300">{label}</h2><p className={'mt-2 text-2xl font-semibold '+(audit[key]===0?'text-emerald-300':'text-amber-300')}>{audit[key]??'Unavailable'}</p><p className="text-xs text-zinc-400">{audit[key]===0?'No recorded exceptions':'Review required'}</p></article>)}</div>
   <section className="rounded-lg border border-white/10 p-5"><h2 className="text-xl font-semibold">Recorded commerce activity</h2><dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">{([['Paid Vault orders',audit.paid_vault],['Paid Store orders',audit.paid_store],['Processed refunds',audit.processed_refunds],['Shipments',audit.shipments],['Support requests',audit.support_requests]] as const).map(([label,n])=><div key={label}><dt className="text-xs text-zinc-400">{label}</dt><dd className="text-xl font-semibold">{n}</dd></div>)}</dl><Link href="/admin/payments/webhooks" className="mt-4 inline-block text-sm text-amber-300">Review payment events</Link></section>
   <section className="space-y-3 rounded-lg border border-white/10 p-5"><h2 className="text-xl font-semibold">Invoice draft previews</h2><p className="text-sm text-zinc-400">Recent orders with a recorded payment. Previews are admin-only and do not issue or number tax invoices.</p><Link href="/admin/commerce/compliance" className="block text-sm text-amber-300">Compliance reviews and ledger export</Link><Link href="/admin/commerce/tax" className="text-sm text-amber-300">Supplier and tax settings</Link>
    {!audit.recent_orders.length&&<p>No eligible paid order records.</p>}
    {audit.recent_orders.map(o=><div key={o.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3"><div><p className="font-semibold">{orderReference(o.id)}</p><p className="text-sm text-zinc-400">{o.currency} {o.total_amount} · {o.payment_status.replaceAll('_',' ')}</p></div><Link href={'/admin/commerce/audit/'+o.id} className="rounded border border-amber-300/40 px-3 py-2 text-sm text-amber-300">Preview draft</Link></div>)}
   </section>
  </>}
 </section>
}
