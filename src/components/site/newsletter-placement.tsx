'use client'
import {usePathname} from 'next/navigation'
import {NewsletterForm} from './newsletter-form'
import Link from 'next/link'
export function NewsletterPlacement(){
 const path=usePathname()
 const sectionSource=path.split('/')[1]
 if(!['daily','tv','circle','vault','store'].includes(sectionSource)||['/circle/new','/store/cart','/store/checkout'].some(x=>path===x||path.startsWith(x+'/')))return null
 return <section aria-label="The Evolution Brief" className="mx-auto my-8 max-w-5xl border border-amber-300/20 bg-[#14181d] p-5 sm:p-8"><div className="grid gap-6 lg:grid-cols-2"><div><p className="section-index">Your weekly briefing</p><h2 className="mt-2 text-2xl font-bold text-white">The Evolution Brief</h2><p className="mt-3 text-zinc-300">Sharper thinking. Stronger habits. Higher standards.</p><Link href="/newsletter" className="mt-3 inline-block text-sm text-amber-300">Explore the newsletter →</Link></div><NewsletterForm source={sectionSource as 'daily'|'tv'|'circle'|'vault'|'store'}/></div></section>
}
