import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-950 px-6 py-16 text-zinc-100">
      <section aria-labelledby="not-found-title" className="w-full max-w-2xl border border-white/10 bg-zinc-900/60 p-8 sm:p-12">
        <Link href="/" className="site-wordmark text-white" aria-label="EvoLeveX home">EvoLeveX</Link>
        <p className="mt-10 text-sm font-semibold uppercase tracking-widest text-amber-300">404 / Page not found</p>
        <h1 id="not-found-title" className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">Find your next direction.</h1>
        <p className="mt-5 max-w-lg leading-7 text-zinc-300">This page is unavailable or may have moved. Continue exploring the EvoLeveX ecosystem.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="button button-primary">Return home</Link>
          <Link href="/daily" className="button button-secondary">Explore Evo Daily</Link>
          <Link href="/tv" className="button button-secondary">Explore Evo TV</Link>
        </div>
        <p className="mt-10 border-t border-white/10 pt-5 text-sm text-amber-300">Evolve. Elevate. Excel.</p>
      </section>
    </main>
  )
}
