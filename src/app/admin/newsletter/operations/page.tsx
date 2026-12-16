import Link from 'next/link'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {launchChecks,launchAuthorized} from '@/lib/newsletter-launch'
import {marketingUsage,marketingWindowLimit,providerReadiness} from '@/lib/newsletter-marketing'
export const dynamic='force-dynamic'
export default async function Operations(){
 await requireAdmin()
 const db=createServiceRoleClient()
 const [provider,usage]=await Promise.all([providerReadiness(),marketingUsage().catch(()=>null)])
 const [heartbeat,review,pending,approved]=await Promise.all([
 db.from('evo_newsletter_scheduler_state').select('last_started_at,last_finished_at,last_result').eq('id',1).single(),
 db.from('evo_newsletter_campaigns').select('id,title,status,review_reason,provider_id,provider_list_id,worker_started_at').in('status',['dispatching','needs_review']).order('created_at',{ascending:false}).limit(50),
 db.from('evo_newsletter_subscribers').select('id',{count:'exact',head:true}).eq('provider_suppression_pending',true),
 db.from('evo_newsletter_campaigns').select('id',{count:'exact',head:true}).eq('status','planned').not('approved_at','is',null)
 ])
 return <section className="grid gap-6"><header><Link href="/admin/newsletter" className="text-amber-300">← Newsletter dashboard</Link><h1 className="mt-3 text-4xl font-bold">Launch readiness &amp; operations</h1><p className="mt-3 text-zinc-400">Configuration presence is not proof of provider connectivity. No credentials are displayed.</p></header><p className="border border-amber-300/20 p-4">Launch gate: {launchAuthorized()?'Operator verified flag set':'Locked'} · Marketing flag: {process.env.NEWSLETTER_MARKETING_ENABLED==='true'?'On':'Off'}</p><div className="grid gap-2 sm:grid-cols-2">{launchChecks().map(c=><div key={c.label} className="border border-white/10 p-4"><strong>{c.label}</strong><p>{c.configured?'Configured — unverified':'Missing'}</p></div>)}</div>{[heartbeat,review,pending,approved].some(x=>x.error)&&<p role="alert">Some database diagnostics are unavailable.</p>}<h2 className="text-2xl font-bold">Provider &amp; sending budget</h2><p>Brevo folder connection: {provider.connected&&provider.folderMatches?'Verified':'Unavailable or mismatched'}</p><p>Campaign recipients submitted in last 24 hours: {usage??'Unavailable'} / {marketingWindowLimit}</p><p className="text-sm text-zinc-400">Local rolling marketing budget only; Brevo enforces account-wide credits, including other email activity.</p><h2 className="text-2xl font-bold">Scheduler health</h2><p>Last started: {heartbeat.data?.last_started_at??'Never observed'}</p><p>Last finished: {heartbeat.data?.last_finished_at??'Never observed'}</p><p>Last result: {heartbeat.data?.last_result??'—'}</p><p>Approved plans: {approved.count??'—'} · Pending suppressions: {pending.count??'—'}</p><h2 className="text-2xl font-bold">Dispatch and recovery queue</h2>{review.data?.map(c=><article key={c.id} className="border border-white/10 p-4"><strong>{c.title}</strong><p>{c.status} · {c.review_reason??'—'}</p><p>Provider campaign: {c.provider_id??'—'} · List: {c.provider_list_id??'—'}</p><p>Worker started: {c.worker_started_at??'—'}</p></article>)}<p className="text-sm text-zinc-400">Uncertain operations require comparison with Brevo before any retry. Quarantine never resends or resets an existing campaign.</p><Link className="text-amber-300" href="/admin/newsletter/campaigns">Campaign workspace</Link></section>
}
