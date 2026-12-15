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
 return <section className="grid gap-5"><Link href="/account" className="text-amber-300">← Account</Link><h1 className="text-3xl font-bold">Newsletter preferences</h1><p>Newsletter membership is optional and separate from your EvoLeveX account.</p>{result&&<p role="status">{result==='withdrawn'?'Newsletter consent withdrawn.':'Could not update preference.'}</p>}{record?.error?<p role="alert">Preference unavailable.</p>:<p>Account email subscription: {record?.data?.status??'Not subscribed or unavailable'}</p>}<NewsletterForm source="account" defaultEmail={email??''}/>{record?.data&&record.data.status!=='unsubscribed'&&<form action={withdrawNewsletter}><button className="border border-white/20 p-3">Unsubscribe account email</button></form>}<p className="text-sm text-zinc-400">For other email addresses, use the unsubscribe link in your email or contact support.</p></section>
}
