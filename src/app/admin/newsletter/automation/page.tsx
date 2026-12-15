import Link from 'next/link'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {createWeeklyDraft} from './actions'
export const dynamic='force-dynamic'
export default async function Automation({searchParams}:{searchParams:Promise<{result?:string}>}){
 await requireAdmin()
 const {result}=await searchParams
 const {data,error}=await createServiceRoleClient().from('evo_newsletter_editions').select('id,title,status,created_at').like('title','The Evolution Brief — Week of %').order('created_at',{ascending:false}).limit(30)
 return <section className="grid gap-6"><header><Link href="/admin/newsletter" className="text-amber-300">← Newsletter dashboard</Link><h1 className="mt-3 text-4xl font-bold">Weekly editorial workflow</h1><p className="text-zinc-400">Prepare the Sunday edition for review. Draft generation never creates or approves a campaign.</p></header>{result&&<p role="status">{result==='exists'?'A draft for this week already exists.':'Draft preparation failed.'}</p>}<form action={createWeeklyDraft} className="grid gap-3 border border-white/10 p-5"><h2 className="text-xl font-bold">Generate weekly starter draft</h2><p>Uses the current week in IST and recent public EvoLeveX content. One draft per week.</p><button className="button-primary p-3">Prepare weekly edition</button></form><h2 className="text-2xl font-bold">Recent weekly editions</h2>{error&&<p role="alert">Edition history unavailable.</p>}{data?.map(e=><div key={e.id} className="flex justify-between border-b border-white/10 py-3"><span>{e.title} · {e.status}</span><Link className="text-amber-300" href={'/admin/newsletter/editor?id='+e.id}>Open Studio</Link></div>)}<p className="text-sm text-zinc-400">Automatic recurring execution is not configured; use this workflow manually until launch.</p></section>
}
