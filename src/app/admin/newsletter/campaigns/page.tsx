import Link from 'next/link'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {planCampaign,cancelCampaign,sendTest} from './actions'
export const dynamic='force-dynamic'
const field='w-full border border-white/20 bg-black/40 p-3 text-white'
const messages:Record<string,string>={planned:'Campaign plan saved. No emails have been sent.',cancelled:'Campaign plan cancelled.',invalid:'Choose a valid edition or future schedule.',conflict:'Request could not be completed. Check existing campaign or recent test.',disabled:'Test delivery is disabled until provider setup.',testaccepted:'Brevo accepted the internal test request. Check the test inbox.',review:'Delivery outcome needs review. Do not retry blindly.'}
export default async function Campaigns({searchParams}:{searchParams:Promise<{result?:string}>}){
 await requireAdmin()
 const {result}=await searchParams,db=createServiceRoleClient()
 const [editions,campaigns,tests,count]=await Promise.all([
 db.from('evo_newsletter_editions').select('id,title,status').order('updated_at',{ascending:false}).limit(100),
 db.from('evo_newsletter_campaigns').select('id,title,subject,status,scheduled_at,created_at').order('created_at',{ascending:false}).limit(100),
 db.from('evo_newsletter_test_sends').select('id,edition_id,status,created_at').order('created_at',{ascending:false}).limit(30),
 db.from('evo_newsletter_subscribers').select('id',{count:'exact',head:true}).eq('status','confirmed')
 ])
 const enabled=process.env.NEWSLETTER_TEST_SEND_ENABLED==='true'&&Boolean(process.env.BREVO_API_KEY&&process.env.NEWSLETTER_SENDER_EMAIL&&process.env.NEWSLETTER_TEST_EMAIL)
 const format=(v:string|null)=>v?new Date(v).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST':'—'
 return <section className="grid gap-6"><header><Link href="/admin/newsletter" className="text-amber-300">← Newsletter dashboard</Link><h1 className="mt-3 text-4xl font-bold">Campaign workspace</h1><p className="mt-3 text-zinc-400">Prepare campaigns and internal tests. Bulk delivery is not connected; saved schedules are plans only.</p></header>
 {[editions,campaigns,tests,count].some(x=>x.error)&&<p role="alert">Some campaign data is unavailable. Verify database setup.</p>}
 {result&&<p role="status" className="text-amber-300">{messages[result]??'Request processed.'}</p>}
 <div className="grid gap-4 md:grid-cols-2"><form action={planCampaign} className="grid gap-3 border border-white/10 p-5"><h2 className="text-xl font-bold">Plan a campaign</h2><label>Ready edition<select required name="edition" className={field}><option value="">Select edition</option>{editions.data?.filter(e=>e.status==='ready').map(e=><option key={e.id} value={e.id}>{e.title}</option>)}</select></label><p>Audience: confirmed subscribers ({count.count??'—'} currently)</p><label>Timing<select name="mode" className={field}><option value="now">Plan immediate send (not sent)</option><option value="later">Plan scheduled send</option></select></label><label>Scheduled date and time (IST)<input type="datetime-local" name="time" className={field}/></label><button className="button-primary p-3">Save campaign plan</button></form>
 <form action={sendTest} className="grid content-start gap-3 border border-white/10 p-5"><h2 className="text-xl font-bold">Internal test email</h2><p className="text-sm text-zinc-400">{enabled?'Sends only to the configured internal test inbox.':'Disabled until Brevo and internal inbox are configured.'}</p><label>Saved edition<select required name="edition" className={field}><option value="">Select edition</option>{editions.data?.map(e=><option key={e.id} value={e.id}>{e.title}</option>)}</select></label><button disabled={!enabled} className="button-primary p-3 disabled:opacity-40">Send internal test</button></form></div>
 <h2 className="text-2xl font-bold">Campaign plans</h2><ul className="divide-y divide-white/10">{campaigns.data?.map(c=><li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><strong>{c.title}</strong><p className="text-sm text-zinc-400">{c.subject} · {c.status} · {format(c.scheduled_at)}</p></div>{c.status==='planned'&&<form action={cancelCampaign}><input type="hidden" name="id" value={c.id}/><button className="border border-white/20 p-2">Cancel plan</button></form>}</li>)}</ul>
 <h2 className="text-2xl font-bold">Internal test history</h2><ul>{tests.data?.map(t=><li key={t.id} className="border-b border-white/10 py-3">{format(t.created_at)} · {t.status}</li>)}</ul></section>
}
