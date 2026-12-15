import type { Metadata } from 'next'
import Link from 'next/link'
import { NewsletterForm } from '@/components/site/newsletter-form'
export const metadata: Metadata = {title:'The Evolution Brief — Newsletter',description:'Weekly insights for sharper thinking, stronger habits and higher standards.',alternates:{canonical:'/newsletter'}}
export default async function NewsletterPage({searchParams}:{searchParams:Promise<{source?:string}>}){
 const {source}=await searchParams
 const placement=source==='sidebar'||source==='footer'?source:'newsletter'
 return <main className="mx-auto max-w-5xl px-5 py-10 sm:px-10 sm:py-16">
 <section className="border border-white/10 bg-[#14181d] p-6 sm:p-12">
 <p className="section-index">EvoLeveX exclusive newsletter</p>
 <h1 className="mt-4 text-4xl font-bold sm:text-6xl">The Evolution Brief</h1>
 <p className="mt-4 text-xl font-semibold text-amber-300">Sharper thinking. Stronger habits. Higher standards.</p>
 <p className="my-6 max-w-2xl text-zinc-300 leading-7">A weekly briefing on mindset, discipline, relationships, performance and life strategy for men committed to deliberate growth.</p>
 <NewsletterForm source={placement}/>
 </section>
 <section className="mt-8 grid gap-4 sm:grid-cols-3">{['The mindset shift','The weekly strategy','The evolution challenge'].map(title=><article key={title} className="border border-white/10 bg-[#14181d] p-5"><h2 className="text-xl font-bold">{title}</h2><p className="mt-3 text-sm text-zinc-400">Practical perspectives to turn intelligence into action.</p></article>)}</section>
 <p className="mt-8"><Link href="/daily" className="text-amber-300">Explore Evo Daily while you wait →</Link></p>
 </main>
}
