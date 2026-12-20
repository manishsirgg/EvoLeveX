'use client'

import { useEffect, useState } from 'react'

const messages: Record<string, { title: string; body: string; tone: 'success' | 'error' | 'info' }> = {
  submitted: { title: 'Review submitted successfully', body: 'Thank you. Your review has been received and is awaiting moderation. It will appear publicly after approval.', tone: 'success' },
  duplicate: { title: 'Your review is already on record', body: 'An active review for this book or product already exists on your account. It may be awaiting moderation or already published. You do not need to submit it again.', tone: 'info' },
  failed: { title: 'We could not submit your review', body: 'Something went wrong while saving your review. Please try again in a moment. If the problem continues, contact support.', tone: 'error' },
  invalid: { title: 'Please check your review', body: 'Make sure the rating, title and review text are valid. The review text must contain no more than 100 words.', tone: 'error' },
}

export function ReviewSubmissionNotice() {
  const [notice, setNotice] = useState<{ title: string; body: string; tone: 'success' | 'error' | 'info' } | null>(null)
  useEffect(() => {
    const status = new URLSearchParams(window.location.search).get('review')
    setNotice(status ? messages[status] ?? null : null)
  }, [])
  if (!notice) return null
  const tone = notice.tone === 'success' ? 'border-emerald-500/40 bg-emerald-500/10' : notice.tone === 'error' ? 'border-red-500/40 bg-red-500/10' : 'border-amber-500/40 bg-amber-500/10'
  return <div role={notice.tone === 'error' ? 'alert' : 'status'} aria-live="polite" className={`mt-4 rounded-lg border p-4 ${tone}`}>
    <p className="font-semibold text-white">{notice.title}</p>
    <p className="mt-1 text-sm leading-6 text-zinc-300">{notice.body}</p>
  </div>
}
