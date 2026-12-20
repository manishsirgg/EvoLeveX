import { requireAdmin } from '@/lib/admin-auth'
import { createClient } from '@/lib/supabase/server'
import { moderateProductReview } from '@/app/(site)/reviews/actions'
import { DeletePublishedReviewButton } from '@/components/admin/delete-published-review-button'
import Link from 'next/link'

export default async function AdminProductReviewsPage() {
  await requireAdmin()
  const supabase = await createClient()
  const pageSize = 500
  const pendingReviews: any[] = []
  let pendingOffset = 0
  let pendingError: unknown = null
  while (true) {
    const result = await supabase.from('evo_product_reviews')
      .select('id,product_type,product_id,user_id,rating,title,body,status,created_at')
      .eq('status', 'pending').order('created_at', { ascending: true })
      .range(pendingOffset, pendingOffset + pageSize - 1)
    if (result.error) { pendingError = result.error; break }
    pendingReviews.push(...(result.data ?? []))
    if ((result.data ?? []).length < pageSize) break
    pendingOffset += pageSize
  }
  const { data: recentReviewed, error: reviewedError } = await supabase.from('evo_product_reviews')
    .select('id,product_type,product_id,user_id,rating,title,body,status,created_at')
    .neq('status', 'pending').order('created_at', { ascending: false }).limit(100)
  const error = pendingError || reviewedError
  const reviews = [...pendingReviews, ...(recentReviewed ?? [])]
  const userIds = [...new Set(reviews.map((r) => r.user_id))]
  const { data: profiles } = userIds.length
    ? await supabase.from('profiles').select('id,display_name,username').in('id', userIds)
    : { data: [] }
  const names = new Map((profiles ?? []).map((p) => [p.id, p.display_name?.trim() || p.username?.trim() || 'EvoLeVeX member']))
  const vaultIds = reviews.filter(r=>r.product_type==='vault').map(r=>r.product_id)
  const storeIds = reviews.filter(r=>r.product_type==='store').map(r=>r.product_id)
  const [vault,store] = await Promise.all([
    vaultIds.length ? supabase.from('evo_vault_products').select('id,name,slug').in('id',vaultIds) : Promise.resolve({data:[]}),
    storeIds.length ? supabase.from('evo_store_products').select('id,name,slug').in('id',storeIds) : Promise.resolve({data:[]}),
  ])
  const products = new Map<string, { id: string; name: string; slug: string; type: 'vault' | 'store' }>([
    ...(vault.data ?? []).map((p) => [p.id, { id: p.id, name: p.name, slug: p.slug, type: 'vault' as const }] as const),
    ...(store.data ?? []).map((p) => [p.id, { id: p.id, name: p.name, slug: p.slug, type: 'store' as const }] as const),
  ])
  const pending = pendingReviews.length
  return <section aria-labelledby="reviews-admin-title">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-amber-300">Evo Vault · Evo Store</p><h1 id="reviews-admin-title" className="mt-3 text-3xl font-semibold sm:text-4xl">Product reviews</h1><p className="mt-3 text-zinc-400">Moderate customer feedback before it appears on public product pages.</p></div><div className="border border-amber-300/20 bg-amber-300/5 px-5 py-3"><p className="text-xs uppercase tracking-wider text-amber-200">Awaiting approval</p><p className="mt-1 text-2xl font-semibold text-white">{pending}</p></div></header>
    {error ? <p role="alert" className="mt-6 border border-rose-400/30 p-5 text-rose-200">Reviews could not be loaded. Apply the product review database migrations and try again.</p> : null}
    {!error && !reviews.length ? <div className="mt-7 border border-dashed border-white/15 p-10 text-center"><h2 className="text-xl font-semibold">No reviews yet</h2><p className="mt-2 text-sm text-zinc-400">Customer submissions will appear here for approval.</p></div> : null}
    <div className="mt-7 space-y-4">{reviews.map(review=>{const product=products.get(review.product_id);return <article key={review.id} className="border border-white/10 bg-zinc-900/50 p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-wider text-amber-300">{review.product_type} · {review.status}</p><h2 className="mt-2 text-lg font-semibold text-white">{review.title}</h2><p className="mt-1 text-sm text-zinc-400">{product?.name ?? 'Product unavailable'} · {names.get(review.user_id) ?? 'EvoLeVeX member'}</p></div><p className="text-lg tracking-widest text-amber-300">{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)}</p></div><p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-zinc-300">{review.body}</p>{product ? <Link href={`/${product.type}/${product.slug}`} className="mt-4 inline-flex text-xs text-amber-200 underline">View product ↗</Link> : null}{review.status==='pending' ? <div className="mt-5 flex flex-wrap gap-3"><form action={moderateProductReview}><input type="hidden" name="review_id" value={review.id}/><input type="hidden" name="status" value="approved"/><button className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-bold text-black">Approve review</button></form><form action={moderateProductReview}><input type="hidden" name="review_id" value={review.id}/><input type="hidden" name="status" value="rejected"/><button className="rounded-md border border-rose-400/40 px-4 py-2 text-sm font-semibold text-rose-200">Reject</button></form></div> : review.status==='approved' ? <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-zinc-500">Published · {new Date(review.created_at).toLocaleDateString('en-IN')}</p><DeletePublishedReviewButton reviewId={review.id}/></div> : <p className="mt-4 text-xs text-zinc-500">Moderated on {new Date(review.created_at).toLocaleDateString('en-IN')}</p>}</article>})}</div>
  </section>
}
