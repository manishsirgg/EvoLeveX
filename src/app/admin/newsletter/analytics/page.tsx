import Link from 'next/link'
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
 const metrics=['sent','delivered','uniqueViews','uniqueClicks','hardBounces','softBounces','unsubscriptions','complaints']
 return <section className="grid gap-6"><header><Link href="/admin/newsletter" className="text-amber-300">← Newsletter dashboard</Link><h1 className="mt-3 text-4xl font-bold">Campaign analytics</h1><p className="text-zinc-400">Provider-reported statistics. Opens are estimates and may be affected by privacy features. No data is shown as zero unless reported.</p></header>{result&&<p role="status">{result==='saved'?'Statistics updated.':result==='disabled'?'Brevo is not configured.':'Statistics unavailable.'}</p>}{error&&<p role="alert">Campaign data unavailable.</p>}{data?.map(c=>{const stats=providerStats(c.provider_stats);return <article key={c.id} className="grid gap-3 border border-white/10 p-5"><h2 className="text-xl font-bold">{c.title}</h2><p>{c.status} · Selected audience {c.audience_count??'—'}</p><div className="grid grid-cols-2 gap-2 md:grid-cols-4">{metrics.map(m=><div key={m} className="bg-zinc-900 p-3"><p className="text-xs text-zinc-400">{m}</p><strong className="text-xl">{stats?.[m]??'—'}</strong></div>)}</div><p className="text-xs">Last refresh: {c.stats_synced_at??'Not synchronized'}</p>{c.provider_id&&<form action={refreshStats}><input type="hidden" name="id" value={c.id}/><button disabled={!process.env.BREVO_API_KEY} className="button-primary p-2 disabled:opacity-40">Refresh provider statistics</button></form>}</article>})}{!error&&!data?.length&&<p>No campaigns yet.</p>}</section>
}
