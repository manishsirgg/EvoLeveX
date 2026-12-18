import Link from 'next/link'
import {requireAdmin} from '@/lib/admin-auth'
import {getAdminDashboardCounts} from '@/lib/admin-dashboard'
import {storeCustomerPaymentEnabled} from '@/lib/store-customer-payment-enabled'

type Metric={label:string;value:number|null}
function Metrics({metrics}:{metrics:Metric[]}){
 return <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">{metrics.map(m=><div key={m.label} className="min-w-0 border border-white/10 bg-black/20 p-3"><dt className="text-xs leading-5 text-zinc-400">{m.label}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums text-white">{m.value===null?<span className="text-sm font-normal text-zinc-400">Unavailable</span>:m.value.toLocaleString('en-IN')}</dd></div>)}</dl>
}
function Module({title,eyebrow,description,metrics,href,action,secondary}:{title:string;eyebrow:string;description:string;metrics:Metric[];href:string;action:string;secondary?:{href:string;label:string}}){
 return <article className="flex flex-col gap-4 border border-white/10 bg-zinc-900/40 p-5 sm:p-6">
  <div><p className="text-[.65rem] font-semibold uppercase tracking-[.18em] text-amber-300">{eyebrow}</p><h2 className="mt-2 text-xl font-semibold text-white">{title}</h2><p className="mt-2 text-sm leading-6 text-zinc-400">{description}</p></div>
  <Metrics metrics={metrics}/>
  <div className="mt-auto flex flex-wrap items-center gap-4"><Link href={href} className="text-sm font-semibold text-amber-300 hover:text-amber-100">{action} →</Link>{secondary&&<Link href={secondary.href} className="text-sm font-semibold text-zinc-300 hover:text-white">{secondary.label}</Link>}</div>
 </article>
}
export default async function AdminDashboard(){
 await requireAdmin()
 const s=await getAdminDashboardCounts()
 const checkoutGate=storeCustomerPaymentEnabled()
 return <section aria-labelledby="admin-dashboard-title" className="space-y-8">
  <header className="flex flex-wrap items-end justify-between gap-4">
   <div><p className="text-xs font-semibold uppercase tracking-[.22em] text-amber-300">Operations · Overview</p><h1 id="admin-dashboard-title" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Dashboard</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">Manage content, community, products, orders and payment operations from one secure workspace.</p></div>
   <Link href="/admin/store/orders" className="button-primary px-4 py-3 text-sm">Review Store orders</Link>
  </header>
  <section aria-labelledby="attention-title" className="border border-white/10 bg-zinc-900/50 p-5 sm:p-6">
   <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="attention-title" className="text-lg font-semibold">Operational attention</h2><span className="text-xs text-zinc-400">Current database records</span></div>
   <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   {([{label:'Pending Store orders',value:s.pendingStore,href:'/admin/store/orders'},{label:'Failed payment events',value:s.failedEvents,href:'/admin/payments/webhooks'},{label:'Pending member reports',value:s.reports,href:'/admin/circle/reports'},{label:'Draft Store products',value:s.draftStore,href:'/admin/store/products'}]).map(m=><Link key={m.label} href={m.href} className="border border-white/10 bg-black/20 p-4 hover:border-amber-300/40"><p className="text-xs text-zinc-400">{m.label}</p><p className="mt-2 text-2xl font-semibold tabular-nums text-white">{m.value===null?'—':m.value}</p><p className="mt-2 text-xs text-amber-300">{m.value===null?'Count unavailable':'Review →'}</p></Link>)}
   </div>
  </section>
  <section aria-labelledby="commerce-title" className="space-y-4">
   <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="commerce-title" className="text-xs font-semibold uppercase tracking-[.18em] text-zinc-400">Commerce & payments</h2><Link href="/admin/commerce/audit" className="text-sm font-semibold text-amber-300">Commerce audit & invoice drafts →</Link></div>
   <div className="grid gap-4 xl:grid-cols-2">
    <Module title="Evo Store" eyebrow="Physical commerce" description="Manage merchandise, variants, inventory and catalogue publication." metrics={[{label:'Products',value:s.store},{label:'Drafts',value:s.draftStore},{label:'Published',value:s.publishedStore}]} href="/admin/store" action="Manage Store" secondary={{href:'/admin/store/readiness',label:'Catalog readiness'}}/>
    <Module title="Store orders" eyebrow="Fulfilment" description="Review physical orders, payment status and shipment records." metrics={[{label:'All Store orders',value:s.storeOrders},{label:'Paid orders',value:s.paidStore},{label:'Pending orders',value:s.pendingStore}]} href="/admin/store/orders" action="Manage orders"/>
    <Module title="Evo Vault" eyebrow="Digital commerce" description="Manage books, courses and digital product availability." metrics={[{label:'Products',value:s.vault},{label:'Active',value:s.activeVault}]} href="/admin/vault" action="Manage Vault" secondary={{href:'/admin/vault/products',label:'Products'}}/>
    <Module title="Payments / Webhooks" eyebrow="Financial operations" description={checkoutGate?'Store checkout environment gate enabled; commercial readiness still requires verification.':'Store checkout environment gate disabled. Existing payment reconciliation remains separate.'} metrics={[{label:'Failed events',value:s.failedEvents},{label:'Received / processing',value:s.pendingEvents}]} href="/admin/payments/webhooks" action="Review payment events"/>
   </div>
  </section>
  <section aria-labelledby="content-title" className="space-y-4">
   <h2 id="content-title" className="text-xs font-semibold uppercase tracking-[.18em] text-zinc-400">Content & community</h2>
   <div className="grid gap-4 xl:grid-cols-2">
    <Module title="Evo Daily" eyebrow="Articles" description="Manage articles, drafts and publication schedules." metrics={[{label:'Articles',value:s.articles},{label:'Published',value:s.publishedArticles},{label:'Drafts',value:s.draftArticles}]} href="/admin/daily" action="Manage articles"/>
    <Module title="Evo TV" eyebrow="Videos" description="Manage video publishing, series and schedules." metrics={[{label:'Videos',value:s.videos},{label:'Public',value:s.publicVideos},{label:'Scheduled',value:s.scheduledVideos}]} href="/admin/tv" action="Manage videos"/>
    <Module title="Evo Circle" eyebrow="Community" description="Manage member discussions, topics and moderation." metrics={[{label:'Discussions',value:s.discussions},{label:'Pending reports',value:s.reports}]} href="/admin/circle" action="Manage community" secondary={{href:'/admin/circle/reports',label:'Report queue'}}/>
   </div>
  </section>
 </section>
}
