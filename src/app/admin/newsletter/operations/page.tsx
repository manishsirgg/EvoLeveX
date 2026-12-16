import {Refresh} from '../refresh-view'
import {Header,ist,panel} from '../dashboard-ui'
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
 const next=heartbeat.data?.last_started_at?new Date(Math.floor(new Date(heartbeat.data.last_started_at).getTime()/300000)*300000+300000).toISOString():null
 return <section className="grid gap-6"><Header title="Launch readiness & operations" area="Operations" description="Configuration presence is not proof of provider connectivity. No credentials are displayed."/><Refresh/><p className="rounded-xl border border-amber-300/20 bg-amber-400/5 p-4">Launch gate: {launchAuthorized()?'Operator verified flag set':'Locked'} · Marketing flag: {process.env.NEWSLETTER_MARKETING_ENABLED==='true'?'On':'Off'}</p><div className="grid gap-2 sm:grid-cols-2">{launchChecks().map(c=><div key={c.label} className={panel}><strong>{c.label}</strong><p>{c.configured?'Configured — unverified':'Missing'}</p></div>)}</div>{[heartbeat,review,pending,approved].some(x=>x.error)&&<p role="alert">Some database diagnostics are unavailable.</p>}<div className={panel+" grid gap-3"}><h2 className="text-xl font-bold">Provider &amp; sending budget</h2><p>Brevo folder connection: {provider.connected&&provider.folderMatches?'Verified':'Unavailable or mismatched'}</p><p>Campaign recipients submitted in last 24 hours: {usage??'Unavailable'} / {marketingWindowLimit}</p><p className="text-sm text-zinc-400">Local rolling marketing budget only; Brevo enforces account-wide credits, including other email activity.</p></div><div className={panel+" grid gap-3"}><h2 className="text-xl font-bold">Scheduler health</h2><p>Last started: {ist(heartbeat.data?.last_started_at)}</p><p>Last finished: {ist(heartbeat.data?.last_finished_at)}</p><p>Next expected after last run (5-minute schedule): {ist(next)}</p><p className="text-xs text-zinc-400">Expected cadence, not confirmation of the next execution.</p><p>Last result: {heartbeat.data?.last_result??'—'}</p><p>Approved plans: {approved.count??'—'} · Pending suppressions: {pending.count??'—'}</p></div><h2 className="text-2xl font-bold">Dispatch and recovery queue</h2>{!review.error&&!review.data?.length&&<p className={panel}>No active dispatch or recovery items.</p>}{review.data?.map(c=><article key={c.id} className={panel}><strong>{c.title}</strong><p>{c.status} · {c.review_reason??'—'}</p><p>Provider campaign: {c.provider_id??'—'} · List: {c.provider_list_id??'—'}</p><p>Worker started: {ist(c.worker_started_at)}</p></article>)}<p className="text-sm text-zinc-400">Uncertain operations require comparison with Brevo before any retry. Quarantine never resends or resets an existing campaign.</p></section>
}
