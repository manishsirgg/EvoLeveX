'use client'

import { useState } from 'react'

type VaultBookReaderProps = {
  assetId: string | null
  legacyProductId?: string
  title: string
}

type ReaderState = 'closed' | 'loading' | 'ready' | 'error'

export function VaultBookReader({ assetId, legacyProductId, title }: VaultBookReaderProps) {
  const [state, setState] = useState<ReaderState>('closed')
  const [url, setUrl] = useState<string | null>(null)

  async function openReader() {
    if (state === 'loading') return
    setState('loading')
    try {
      const response = await fetch('/api/vault/books/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(assetId ? { assetId } : { productId: legacyProductId }),
      })
      const body: unknown = await response.json().catch(() => null)
      const signedUrl = body && typeof body === 'object' && 'url' in body && typeof body.url === 'string'
        ? body.url : null
      if (!response.ok || !signedUrl) throw new Error('Reader unavailable')
      setUrl(signedUrl)
      setState('ready')
    } catch {
      setState('error')
    }
  }

  function closeReader() {
    setUrl(null)
    setState('closed')
  }

  return (
    <section className="space-y-3" aria-label={`Read ${title} in EvoLeVeX`}>
      <div className="flex flex-wrap gap-2">
        {state === 'ready' ? (
          <button type="button" onClick={closeReader}
            className="button-secondary inline-flex flex-1 items-center justify-center px-4 py-3 text-sm">
            Close reader
          </button>
        ) : (
          <button type="button" onClick={openReader} disabled={state === 'loading'}
            className="button-primary inline-flex flex-1 items-center justify-center px-4 py-3 text-sm">
            {state === 'loading' ? 'Opening book…' : state === 'error' ? 'Try reading again' : 'Read in EvoLeVeX'}
          </button>
        )}
      </div>
      {state === 'error' ? (
        <p role="alert" className="text-xs leading-5 text-rose-300">
          We could not open {title}. Please try again.
        </p>
      ) : null}
      {state === 'ready' && url ? (
        <div className="overflow-hidden rounded-lg border border-white/15 bg-zinc-950">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">{title}</p>
              <p className="text-xs text-zinc-400">In-app PDF reader · Your purchase is verified</p>
            </div>
            <a href={url} target="_blank" rel="noreferrer"
              className="text-xs font-semibold text-amber-300 underline-offset-4 hover:underline">
              Open in new tab
            </a>
          </div>
          <iframe
            key={url}
            src={url}
            title={`PDF reader: ${title}`}
            className="block h-[72vh] min-h-[480px] w-full bg-white"
            referrerPolicy="no-referrer"
          />
          <p className="border-t border-white/10 px-4 py-2 text-xs leading-5 text-zinc-500">
            Use the PDF controls to navigate, search and zoom. The secure reading link expires after one hour; reopen the reader if needed.
          </p>
        </div>
      ) : null}
    </section>
  )
}
