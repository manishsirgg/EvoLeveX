import Link from 'next/link'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {audienceSource,sources} from '@/lib/newsletter-audience'
export const dynamic='force-dynamic'
export default async function Subscribers({searchParams}:{searchParams:Promise<{status?:string,source?:string,page?:string}>}){
 await requireAdmin()
 const p=await searchParams,source=audienceSource(p.source),status=['pending','confirmed','unsubscribed'].includes(p.status??'')?p.status:undefined
 const page=Math.min(10000,Math.max(1,Math.floor(Number(p.page)||1))),db=createServiceRoleClient()
 let q=db.from('evo_newsletter_subscribers').select('id,email,status,source,consent_at,confirmed_at,unsubscribed_at,provider_suppression_pending',{count:'exact'})
 if(status)q=q.eq('status',status)
 if(source)q=q.eq('source',source)
 const [rows,...counts]=await Promise.all([q.order('consent_at',{ascending:false}).order('id').range((page-1)*50,page*50-1),...['pending','confirmed','unsubscribed'].map(s=>db.from('evo_newsletter_subscribers').select('id',{head:true,count:'exact'}).eq('status',s))])
 const params=new URLSearchParams();if(status)params.set('status',status);if(source)params.set('source',source)
 const href=(n:number)=>'/admin/newsletter/subscribers?'+new URLSearchParams({...Object.fromEntries(params),page:String(n)}).toString()
 return <section className="grid gap-6"><header><Link href="/admin/newsletter" className="text-amber-300">← Newsletter dashboard</Link><h1 className="mt-3 text-4xl font-bold">Subscribers &amp; segments</h1></header><div className="grid gap-3 sm:grid-cols-3">{['Pending','Confirmed','Unsubscribed'].map((s,i)=><div className="border border-white/10 p-5" key={s}><p>{s}</p><strong className="text-3xl">{counts[i].count??'—'}</strong></div>)}</div><form className="flex flex-wrap gap-3"><label>Status <select name="status" defaultValue={status??''} className="bg-black border p-2"><option value="">All</option>{['pending','confirmed','unsubscribed'].map(s=><option key={s}>{s}</option>)}</select></label><label>Source <select name="source" defaultValue={source??''} className="bg-black border p-2"><option value="">All</option>{sources.map(s=><option key={s}>{s}</option>)}</select></label><button className="button-primary px-4 py-2">Filter</button></form><Link href={'/api/admin/newsletter/export?'+params.toString()} className="text-amber-300">Export filtered CSV (up to 5,000)</Link>{rows.error?<p role="alert">Subscriber data unavailable.</p>:<><p>{rows.count??0} matching records</p><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Email','Status','Source','Consent date','Confirmation','Withdrawal','Suppression'].map(x=><th className="p-2" key={x}>{x}</th>)}</tr></thead><tbody>{rows.data?.map(s=><tr className="border-t border-white/10" key={s.id}>{[s.email,s.status,s.source,s.consent_at,s.confirmed_at,s.unsubscribed_at,s.provider_suppression_pending?'Review required':'—'].map((v,i)=><td className="p-2" key={i}>{v??'—'}</td>)}</tr>)}</tbody></table></div><nav className="flex gap-4">{page>1&&<Link href={href(page-1)}>Previous</Link>}<span>Page {page}</span>{page*50<(rows.count??0)&&<Link href={href(page+1)}>Next</Link>}</nav></>}</section>
}
