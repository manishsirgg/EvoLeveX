'use client'

import { useCallback, useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { NewsletterForm } from './newsletter-form'

const SUBSCRIBER_KEY = 'evolevex_newsletter_subscribed_v1'
const DISMISSED_KEY = 'evolevex_newsletter_popup_dismissed_session_v1'

export function NewsletterPopup({knownSubscriber}:{knownSubscriber:boolean|null}) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (pathname === '/newsletter' || pathname.startsWith('/newsletter/')) {
      setOpen(false)
      return
    }
    if (knownSubscriber === true) return
    try {
      if (knownSubscriber === null && window.localStorage.getItem(SUBSCRIBER_KEY) === 'yes') return
      if (window.sessionStorage.getItem(DISMISSED_KEY) === 'yes') return
    } catch {
      // If storage is unavailable, keep the signup usable for this visit.
    }
    const timer = window.setTimeout(() => {
      setReady(true)
      setOpen(true)
    }, 7000)
    return () => window.clearTimeout(timer)
  }, [pathname, knownSubscriber])

  const dismiss = useCallback(() => {
    try { window.sessionStorage.setItem(DISMISSED_KEY, 'yes') } catch {}
    setOpen(false)
  }, [])

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, dismiss])

  function subscribed() {
    try {
      window.localStorage.setItem(SUBSCRIBER_KEY, 'yes')
    } catch {
      // The confirmed database record remains the source of truth.
    }
    setOpen(false)
  }

  if (!ready || !open) return null

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) dismiss()
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="newsletter-popup-title" className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto border border-amber-300/25 bg-[#101419] p-6 text-white shadow-2xl sm:p-9">
        <button type="button" onClick={dismiss} aria-label="Close newsletter signup" className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center border border-white/15 text-xl text-zinc-300 transition hover:border-amber-300 hover:text-white">×</button>
        <p className="section-index pr-10">THE EVOLUTION BRIEF · EVOLEVEX</p>
        <h2 id="newsletter-popup-title" className="mt-5 max-w-md text-3xl font-bold leading-tight sm:text-4xl">THINK DEEPER. LIVE BETTER. EVOLVE FURTHER.</h2>
        <p className="mt-4 max-w-md leading-7 text-zinc-300">Get thought-provoking insights on men's psychology, relationships, self-mastery, performance and life strategy delivered to your inbox.</p>
        <div className="mt-7">
          <NewsletterForm source="newsletter" onSubscribed={subscribed} />
        </div>
        <p className="mt-5 text-center text-xs tracking-[0.2em] text-amber-300">EVOLVE. ELEVATE. EXCEL.</p>
      </section>
    </div>
  )
}
