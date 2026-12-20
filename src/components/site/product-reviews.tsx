import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { ReviewBodyField } from '@/components/site/review-body-field'
import { ReviewSubmissionNotice } from '@/components/site/review-submission-notice'
import { submitProductReview } from '@/app/(site)/reviews/actions'

type ReviewProps = { productType: 'vault' | 'store'; productId: string; productSlug: string }
export async function ProductReviews({ productType, productId, productSlug }: ReviewProps) {
  const supabase = await createClient()
  const { data: reviews, error } = await supabase.from('evo_product_reviews')
    .select('id,user_id,rating,title,body,created_at').eq('product_type', productType)
    .eq('product_id', productId).eq('status', 'approved').order('created_at', { ascending: false }).limit(30)
  const rows = reviews ?? []
  const { count: approvedCount } = await supabase.from('evo_product_reviews')
    .select('id', { count: 'exact', head: true }).eq('product_type', productType).eq('product_id', productId).eq('status', 'approved')
  const ratings: number[] = []
  let ratingOffset = 0
  while (true) {
    const result = await supabase.from('evo_product_reviews').select('rating')
      .eq('product_type', productType).eq('product_id', productId).eq('status', 'approved')
      .order('created_at', { ascending: true }).range(ratingOffset, ratingOffset + 999)
    if (result.error || !result.data?.length) break
    ratings.push(...result.data.map((row) => row.rating))
    if (result.data.length < 1000) break
    ratingOffset += 1000
  }
  const ids = [...new Set(rows.map((row) => row.user_id))]
  const { data: profiles } = ids.length ? await supabase.from('profiles').select('id,display_name,username').in('id', ids) : { data: [] }
  const names = new Map((profiles ?? []).map((p) => [p.id, p.display_name?.trim() || p.username?.trim() || 'EvoLeVeX member']))
  const average = ratings.length ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : 0
  const { data: { user } } = await supabase.auth.getUser()
  const { data: activeReview } = user ? await supabase.from('evo_product_reviews').select('id,status').eq('product_type', productType).eq('product_id', productId).eq('user_id', user.id).in('status', ['pending', 'approved']).order('created_at', { ascending: false }).limit(1).maybeSingle() : { data: null }
  const { data: rejectedReview } = user && !activeReview ? await supabase.from('evo_product_reviews').select('id,status').eq('product_type', productType).eq('product_id', productId).eq('user_id', user.id).eq('status', 'rejected').order('created_at', { ascending: false }).limit(1).maybeSingle() : { data: null }
  const existing = activeReview ?? rejectedReview
  const action = submitProductReview.bind(null)
  return <section id="reviews" className="mt-14 border-t border-white/10 pt-10" aria-labelledby="product-reviews-title">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="section-index">Customer feedback</p><h2 id="product-reviews-title" className="mt-2 text-2xl font-semibold text-white">Reviews</h2></div><div className="text-right"><p className="text-2xl font-semibold text-white">{rows.length ? average.toFixed(1) : '—'} <span style={{ color: '#F5C542' }} className="!text-[#F5C542]" aria-label="out of 5 stars">★</span></p><p className="text-xs text-zinc-500">{approvedCount ?? 0} approved review{approvedCount === 1 ? '' : 's'}</p></div></div>
    {error ? <p role="status" className="mt-5 text-sm text-zinc-400">Reviews are temporarily unavailable.</p> : rows.length ? <div className="mt-6 grid gap-4 md:grid-cols-2">{rows.map((review) => <article key={review.id} className="border border-white/10 bg-white/[0.025] p-5"><p className="text-lg tracking-widest" style={{ color: '#F5C542' }} aria-label={review.rating + ' out of 5 stars'}>{'★'.repeat(review.rating)}<span style={{ color: '#52525b' }}>{'☆'.repeat(5-review.rating)}</span></p><h3 className="mt-2 font-semibold text-white">{review.title}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-300">{review.body}</p><p className="mt-4 text-xs text-zinc-500">{names.get(review.user_id) ?? 'EvoLeVeX member'} · Customer review</p></article>)}</div> : <p className="mt-5 text-sm text-zinc-400">Be the first to share an honest review of this product.</p>}
    <div className="mt-8 border border-white/10 bg-zinc-900/40 p-5 sm:p-6"><h3 className="text-lg font-semibold text-white">Write a review</h3><ReviewSubmissionNotice />{!user ? <p className="mt-2 text-sm text-zinc-400">Please <Link className="text-amber-200 underline" href={`/auth/login?next=${encodeURIComponent('/' + productType + '/' + productSlug + '#reviews')}`}>sign in</Link> to submit a review.</p> : existing && existing.status !== 'rejected' ? <p className="mt-2 text-sm text-zinc-300">{existing.status === 'pending' ? 'Your review is awaiting admin approval.' : 'Your review has been published.'}</p> : <>{existing?.status === 'rejected' ? <p className="mt-2 text-sm text-zinc-400">Your previous review was not approved. You can submit a revised review for moderation.</p> : null}<form action={action} className="mt-4 grid gap-4"><input type="hidden" name="product_type" value={productType}/><input type="hidden" name="product_id" value={productId}/><input type="hidden" name="product_slug" value={productSlug}/><label className="grid gap-2 text-sm text-zinc-300">Your rating<select required name="rating" defaultValue="5" className="border border-white/15 bg-[#0b0d11] px-3 py-3 text-white">{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} star{n===1?'':'s'}</option>)}</select></label><label className="grid gap-2 text-sm text-zinc-300">Review title<input required minLength={3} maxLength={120} name="title" className="border border-white/15 bg-[#0b0d11] px-3 py-3 text-white" placeholder="Summarise your experience"/></label><div className="grid gap-2 text-sm text-zinc-300"><label htmlFor="product-review-body">Your review</label><ReviewBodyField /></div><button className="button-primary w-fit px-5 py-3 text-sm font-bold">Submit for approval</button><p className="text-xs text-zinc-500">Reviews are checked by our team before they appear publicly.</p></form></>}</div>
  </section>
}
