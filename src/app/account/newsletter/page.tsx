import Link from 'next/link'
import {redirect} from 'next/navigation'
import {createClient} from '@/lib/supabase/server'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {NewsletterForm} from '@/components/site/newsletter-form'
import {withdrawNewsletter} from './actions'
export const dynamic='force-dynamic'
export default async function AccountNewsletter({searchParams}:{searchParams:Promise<{result?:string}>}){
 const {data:{user}}=await (await createClient()).auth.getUser()
 if(!user)redirect('/auth/login')
 const email=user.email?.trim().toLowerCase()
 const record=email&&user.email_confirmed_at?await createServiceRoleClient().from('evo_newsletter_subscribers').select('status').eq('email',email).maybeSingle():null
 const {result}=await searchParams
 return <section aria-labelledby="newsletter-title" className="space-y-8">
  <header className="account-page-header">
   <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">Communication preferences</p>
   <h1 id="newsletter-title" className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Newsletter preferences</h1>
   <p className="mt-3 max-w-2xl text-base leading-7 text-zinc-400">Choose whether you receive The Evolution Brief. Newsletter membership is optional and separate from your EvoLeveX account.</p>
  </header>
  {result&&<p role="status">{result==='withdrawn'?'Newsletter consent withdrawn.':'Could not update preference.'}</p>}
  <section className="account-panel">
   <div className="account-panel-heading"><div><p className="account-eyebrow">Subscription status</p><h2>Manage your inbox preferences</h2></div></div>
   {record?.error?<p role="alert">Preference unavailable.</p>:<p className="mt-3 text-sm text-zinc-300">Account email subscription: <strong className="text-white">{record?.data?.status??'Not subscribed or unavailable'}</strong></p>}
   <div className="mt-6"><NewsletterForm source="account" defaultEmail={email??''}/></div>
   {record?.data&&record.data.status!=='unsubscribed'&&<form action={withdrawNewsletter} className="mt-5 border-t border-white/10 pt-5"><button className="button-danger px-4 py-3 text-sm">Unsubscribe account email</button></form>}
  </section>
  <p className="text-sm text-zinc-400">For other email addresses, use the unsubscribe link in your email or contact support.</p>
  <Link href="/account" className="account-back-link">← Back to account overview</Link>
 </section>
}
