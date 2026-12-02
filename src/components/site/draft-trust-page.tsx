import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { policyPages, type PolicySlug } from '@/lib/public-trust-pages'

export function draftPolicyMetadata(slug: PolicySlug): Metadata {
  return { title: policyPages[slug].title, robots: { index: false, follow: false } }
}

export function DraftTrustPage({ slug }: { slug: PolicySlug }) {
  if (process.env.NODE_ENV !== 'development' || process.env.VERCEL) notFound()
  const page = policyPages[slug]
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16 sm:px-10">
      <Link href="/" className="text-sm text-amber-300">← EvoLeveX home</Link>
      <p className="mt-8 text-xs font-semibold uppercase tracking-widest text-amber-300">Draft · operator review required</p>
      <h1 className="mt-4 text-4xl font-semibold tracking-tight">{page.title}</h1>
      {page.sections.map(section => (
        <section key={section.heading} className="mt-8 border-t border-white/10 pt-6">
          <h2 className="text-xl font-semibold">{section.heading}</h2>
          <p className="mt-3 leading-7 text-zinc-300">{section.body}</p>
        </section>
      ))}
    </main>
  )
}
