import type { Metadata } from 'next'
import Link from 'next/link'
import { legalOperator, policyPages, type PolicySlug } from '@/lib/public-trust-pages'

export function draftPolicyMetadata(slug: PolicySlug): Metadata {
  return { title: policyPages[slug].title, alternates: { canonical: '/' + slug } }
}

export function DraftTrustPage({ slug }: { slug: PolicySlug }) {
  const page = policyPages[slug]
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16 sm:px-10">
      <Link href="/" className="text-sm text-amber-300">← EvoLeveX home</Link>
      <p className="mt-8 text-xs font-semibold uppercase tracking-widest text-amber-300">EvoLeveX / Policy version {legalOperator.version}</p>
      <h1 className="mt-4 text-4xl font-semibold tracking-tight">{page.title}</h1>
      {page.sections.map(section => (
        <section key={section.heading} className="mt-8 border-t border-white/10 pt-6">
          <h2 className="text-xl font-semibold">{section.heading}</h2>
          <p className="mt-3 leading-7 text-zinc-300">{section.body}</p>
        </section>
      ))}
      <section className="mt-8 border-t border-white/10 pt-6">
        <h2 className="text-xl font-semibold">Operator and contact</h2>
        <address className="mt-3 space-y-2 not-italic leading-7 text-zinc-300">
          <p>{legalOperator.name}</p><p>{legalOperator.address}</p>
          <p><a className="text-amber-300 underline" href={'mailto:' + legalOperator.email}>{legalOperator.email}</a></p>
          <p><a className="text-amber-300 underline" href="tel:+918989601701">{legalOperator.phone}</a></p>
        </address>
      </section>
    </main>
  )
}
