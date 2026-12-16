import {Refresh} from '../refresh-view'
import {Header,ist,panel} from '../dashboard-ui'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {providerStats} from '@/lib/newsletter-audience'
import {refreshStats} from './actions'
export const dynamic='force-dynamic'
export default async function Analytics({searchParams}:{searchParams:Promise<{result?:string}>}){
 await requireAdmin()
 const {result}=await searchParams
 const db=createServiceRoleClient()
 const {data,error}=await db.from('evo_newsletter_campaigns').select('id,title,status,audience_count,provider_id,provider_stats,stats_synced_at').order('created_at',{ascending:false}).limit(100)
 const metrics=[['sent','Sent'],['delivered','Delivered'],['uniqueViews','Unique opens'],['uniqueClicks','Unique clicks'],['hardBounces','Hard bounces'],['softBounces','Soft bounces'],['unsubscriptions','Unsubscribes'],['complaints','Complaints']]
 return <section className="grid gap-6"><Header title="Campaign analytics" area="Performance" description="Provider-reported statistics. Opens are estimates affected by privacy features. Missing data is not zero."/><Refresh/>{result&&<p role="status">{result==='saved'?'Statistics updated.':result==='disabled'?'Brevo is not configured.':'Statistics unavailable.'}</p>}{error&&<p role="alert">Campaign data unavailable.</p>}{data?.map(c=>{const stats=providerStats(c.provider_stats);return <article key={c.id} className={panel+" grid gap-4"}><h2 className="text-xl font-bold">{c.title}</h2><p className="text-sm text-zinc-400">{c.status==='submitted'?'Submitted to Brevo':c.status==='dispatching'?'Preparing delivery':c.status} · Selected audience {c.audience_count??'—'}</p><div className="grid grid-cols-2 gap-2 md:grid-cols-4">{metrics.map(([m,label])=><div key={m} className="rounded-lg border border-white/5 bg-black/20 p-4"><p className="text-xs text-zinc-400">{label}</p><strong className="text-2xl text-amber-300 tabular-nums">{stats?.[m]??'—'}</strong></div>)}</div>{!c.provider_id&&<p className="text-sm text-zinc-400">Statistics become available after provider campaign creation. Refresh provider statistics to retrieve fresh metrics; refreshing this view only reloads saved data.</p>}<p className="text-xs">Last refresh: {c.stats_synced_at?ist(c.stats_synced_at):'Not synchronized'}</p>{c.provider_id&&<form action={refreshStats}><input type="hidden" name="id" value={c.id}/><button disabled={!process.env.BREVO_API_KEY} className="button-primary p-2 disabled:opacity-40">Refresh provider statistics</button></form>}</article>})}{!error&&!data?.length&&<p>No campaigns yet.</p>}</section>
}
