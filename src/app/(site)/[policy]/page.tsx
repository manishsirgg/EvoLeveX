import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { policyPages, type PolicySlug } from '@/lib/public-trust-pages'

type Props = { params: Promise<{ policy: string }> }

function resolvePolicy(slug: string) {
  return Object.hasOwn(policyPages, slug) ? policyPages[slug as PolicySlug] : null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = resolvePolicy((await params).policy)
  return page ? { title: page.title, robots: { index: false, follow: false } } : {}
}

export default async function TrustPage({ params }: Props) {
  const page = resolvePolicy((await params).policy)
  if (!page || process.env.NODE_ENV !== 'development') notFound()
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
