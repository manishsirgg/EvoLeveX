'use client'

import { deletePublishedProductReview } from '@/app/(site)/reviews/actions'

export function DeletePublishedReviewButton({ reviewId }: { reviewId: string }) {
  return (
    <form action={deletePublishedProductReview} onSubmit={(event) => {
      if (!window.confirm('Delete this published review permanently? This cannot be undone.')) event.preventDefault()
    }}>
      <input type="hidden" name="review_id" value={reviewId} />
      <button type="submit" className="rounded-md border border-rose-400/40 px-4 py-2 text-sm font-semibold text-rose-200 transition hover:bg-rose-400/10">
        Delete review
      </button>
    </form>
  )
}
