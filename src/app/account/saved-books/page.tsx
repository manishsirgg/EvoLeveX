import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export default async function SavedBooksPage() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) redirect('/auth/login?next=%2Faccount%2Fsaved-books')
  const { data: saved, error: savedError } = await supabase.from('evo_vault_book_bookmarks')
    .select('vault_product_id,created_at').eq('user_id', user.id).order('created_at', { ascending: false })
  const ids = (saved ?? []).map(row => row.vault_product_id)
  const { data: books, error: booksError } = ids.length ? await supabase.from('evo_vault_products')
    .select('id,name,slug,short_description,cover_image_url').in('id', ids).eq('kind', 'book').eq('is_active', true) : { data: [], error: null }
  const byId = new Map((books ?? []).map(book => [book.id, book]))
  const ordered = ids.flatMap(id => byId.get(id) ?? [])
  return <section className="space-y-8">
    <header><p className="text-xs font-semibold uppercase tracking-[.24em] text-amber-300">Your reading list</p>
      <h1 className="mt-3 text-3xl font-semibold text-white">Saved Books</h1>
      <p className="mt-3 text-zinc-400">Books you have saved to revisit later.</p></header>
    {savedError || booksError ? <p role="alert" className="border border-amber-300/20 p-5 text-sm text-amber-100">Your saved books could not be loaded. Please refresh.</p>
      : ordered.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{ordered.map(book => <article key={book.id} className="border border-white/10 bg-zinc-900/40 p-4">
        {book.cover_image_url ? <img src={book.cover_image_url} alt={'Cover of ' + book.name} className="mb-4 aspect-[3/4] w-full max-h-72 object-contain bg-black/20" /> : null}
        <h2 className="text-lg font-semibold text-white">{book.name}</h2>
        {book.short_description ? <p className="mt-2 text-sm text-zinc-400">{book.short_description}</p> : null}
        <Link className="button-secondary mt-4 inline-flex px-4 py-2 text-sm" href={'/vault/' + encodeURIComponent(book.slug)}>View book</Link>
      </article>)}</div> : <div className="border border-white/10 bg-zinc-900/40 p-8">
        <h2 className="text-xl font-semibold text-white">No saved books yet</h2><p className="mt-2 text-sm text-zinc-400">Use “Save book” on any Evo Vault book to add it here.</p>
        <Link href="/vault" className="button-light mt-5 inline-flex px-5 py-3 text-sm">Explore Evo Vault</Link></div>}
  </section>
}
