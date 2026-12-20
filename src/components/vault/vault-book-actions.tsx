'use client'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

export function VaultBookActions({ productId, productName, productPath, authenticated, initiallySaved }: {
  productId: string; productName: string; productPath: string; authenticated: boolean; initiallySaved: boolean
}) {
  const router = useRouter()
  const pendingRef = useRef(false)
  const [saved, setSaved] = useState(initiallySaved)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  async function toggleSaved() {
    if (!authenticated) { router.push('/auth/login?next=' + encodeURIComponent(productPath)); return }
    if (pendingRef.current) return
    pendingRef.current = true; setPending(true); setMessage('')
    try {
      const response = await fetch('/api/vault/bookmarks', { method: saved ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId }), credentials: 'same-origin', cache: 'no-store' })
      if (!response.ok) throw new Error()
      setSaved((await response.json() as { saved: boolean }).saved)
    } catch { setMessage('Could not update your saved books. Please try again.') }
    finally { pendingRef.current = false; setPending(false) }
  }
  async function shareBook() {
    const url = window.location.href
    try {
      if (navigator.share) await navigator.share({ title: productName, url })
      else { await navigator.clipboard.writeText(url); setMessage('Book link copied. Share it anywhere.'); }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      setMessage('Sharing is unavailable in this browser. Copy the page URL from your address bar.')
    }
  }
  return <div className="flex flex-wrap items-center gap-3">
    <button type="button" onClick={toggleSaved} disabled={pending} aria-pressed={saved}
      className="button-secondary px-4 py-2.5 text-sm font-semibold">{pending ? 'Updating…' : saved ? '♥ Saved book' : '♡ Save book'}</button>
    <button type="button" onClick={shareBook} className="button-secondary px-4 py-2.5 text-sm font-semibold">Share book ↗</button>
    <span role="status" aria-live="polite" className="w-full text-xs text-zinc-400">{message}</span>
  </div>
}
