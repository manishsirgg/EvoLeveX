import Link from 'next/link'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {saveEdition} from './actions'
export const dynamic='force-dynamic'
export default async function NewsletterAdmin({searchParams}:{searchParams:Promise<{edit?:string,preview?:string,result?:string}>}){
 await requireAdmin()
 const params=await searchParams
 const db=createServiceRoleClient()
 const [editions,subscribers,total,pending,confirmed]=await Promise.all([
 db.from('evo_newsletter_editions').select('id,title,subject,status,body,updated_at').order('updated_at',{ascending:false}).limit(100),
 db.from('evo_newsletter_subscribers').select('id,email,status,source,consent_at').order('consent_at',{ascending:false}).limit(100),
 db.from('evo_newsletter_subscribers').select('id',{count:'exact',head:true}),
 db.from('evo_newsletter_subscribers').select('id',{count:'exact',head:true}).eq('status','pending'),
 db.from('evo_newsletter_subscribers').select('id',{count:'exact',head:true}).eq('status','confirmed')
 ])
 const edit=params.edit?await db.from('evo_newsletter_editions').select('id,title,subject,body,status').eq('id',params.edit).maybeSingle():null
 const preview=params.preview?await db.from('evo_newsletter_editions').select('title,subject,body').eq('id',params.preview).maybeSingle():null
 const field='w-full border border-white/20 bg-black/40 px-4 py-3 text-white'
 return <section className="grid gap-8">
 <header><p className="section-index">Audience &amp; publishing</p><h1 className="mt-3 text-4xl font-bold">The Evolution Brief</h1><p className="mt-3 text-zinc-400">Manage independent newsletter editions and consent records. Sending is not connected yet.</p><Link href="/newsletter" className="mt-3 inline-block text-amber-300">View landing page ↗</Link></header>
 {[editions,subscribers,total,pending,confirmed,edit,preview].some(x=>x?.error)&&<p role="alert" className="text-rose-300">Some newsletter data could not be loaded. Verify database setup.</p>}
 <div className="grid gap-3 sm:grid-cols-3">{[['Total requests',total.count],['Pending confirmation',pending.count],['Confirmed',confirmed.count]].map(([label,value])=><div key={label} className="border border-white/10 bg-zinc-900 p-5"><p className="text-zinc-400">{label}</p><strong className="text-3xl">{value??'—'}</strong></div>)}</div>
 {params.result&&<p role="status" className="text-amber-300">{params.result==='saved'?'Edition saved.':params.result==='invalid'?'Check required fields and lengths.':'Edition could not be saved.'}</p>}
 {preview?.data&&<article className="border border-amber-300/30 p-6"><p className="section-index">Private preview</p><h2 className="text-2xl font-bold">{preview.data.title}</h2><p className="mt-2 text-zinc-400">Subject: {preview.data.subject}</p><div className="mt-5 whitespace-pre-wrap break-words">{preview.data.body}</div></article>}
 <form key={edit?.data?.id??'new'} action={saveEdition} className="grid gap-4 border border-white/10 p-5">
 <h2 className="text-2xl font-bold">{edit?.data?'Edit edition':'New edition'}</h2>
 <input type="hidden" name="id" value={edit?.data?.id??''}/>
 <label className="grid gap-2">Edition title<input className={field} name="title" required maxLength={180} defaultValue={edit?.data?.title??''}/></label>
 <label className="grid gap-2">Email subject<input className={field} name="subject" required maxLength={180} defaultValue={edit?.data?.subject??''}/></label>
 <label className="grid gap-2">Newsletter body (plain text)<textarea className={field} name="body" rows={14} maxLength={50000} defaultValue={edit?.data?.body??''}/></label>
 <label className="grid gap-2">Editorial status<select name="status" className={field} defaultValue={edit?.data?.status??'draft'}><option value="draft">Draft</option><option value="ready">Ready for future delivery</option><option value="archived">Archived</option></select></label>
 <button className="button-primary px-5 py-3">Save edition</button><Link href="/admin/newsletter" className="text-amber-300">Start new edition</Link>
 </form>
 <section><h2 className="mb-4 text-2xl font-bold">Editions</h2><p className="text-xs text-zinc-400">Latest 100 editions</p><ul className="divide-y divide-white/10">{editions.data?.map(e=><li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><strong>{e.title}</strong><p className="text-sm text-zinc-400">{e.subject} · {e.status}</p></div><div className="flex gap-4"><Link href={'/admin/newsletter?preview='+e.id} className="text-amber-300">Preview</Link><Link href={'/admin/newsletter?edit='+e.id} className="text-amber-300">Edit</Link></div></li>)}</ul></section>
 <section><h2 className="mb-4 text-2xl font-bold">Subscriber requests</h2><p className="text-sm text-zinc-400">Latest 100 requests. Pending addresses must not receive campaigns until confirmed.</p><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Email','Status','Source','Consent date'].map(x=><th className="p-3" key={x}>{x}</th>)}</tr></thead><tbody>{subscribers.data?.map(s=><tr key={s.id} className="border-t border-white/10"><td className="p-3">{s.email}</td><td className="p-3">{s.status}</td><td className="p-3">{s.source}</td><td className="p-3">{new Date(s.consent_at).toLocaleDateString('en-IN')}</td></tr>)}</tbody></table></div></section>
 </section>
}
