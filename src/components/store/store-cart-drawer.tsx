'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import type { SupportedCurrency } from '@/lib/currency'
import type { ResolvedStoreCartLine, StoreCartSummary } from '@/lib/store-cart-resolver'
import { STORE_CART_MAX_QUANTITY } from '@/lib/store-cart'
import { useStoreCart } from './store-cart-provider'

type Resolution = { lines: ResolvedStoreCartLine[]; summary: StoreCartSummary }

export function StoreCartDrawer({ currency }: { currency: SupportedCurrency }) {
  const { items, itemCount, isHydrated, storageError, drawerOpen, drawerVersion, closeDrawer, setQuantity, removeItem } = useStoreCart()
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const pathname = usePathname()
  const [retry, setRetry] = useState(0)
  const previousPath = useRef(pathname)
  useEffect(() => {
    if (previousPath.current !== pathname) { previousPath.current = pathname; closeDrawer() }
  }, [pathname, closeDrawer])
  const [result, setResult] = useState<{ key: string; data?: Resolution; error?: boolean } | null>(null)
  const key = JSON.stringify({ items, currency, retry, pathname, drawerVersion })
  const current = result?.key === key ? result : null
  const data = current?.data

  useEffect(() => {
    const node = dialog.current
    if (!node) return
    if (!drawerOpen) { if (node.open) node.close(); return }
    if (!node.open) node.showModal()
    closeButton.current?.focus()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous; if (node.open) node.close() }
  }, [drawerOpen])

  useEffect(() => {
    if (!drawerOpen || !isHydrated || !items.length) return
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch('/api/store/cart/resolve', {
          method: 'POST', cache: 'no-store', signal: controller.signal,
          headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }),
        })
        if (!response.ok) throw new Error('cart_resolution_failed')
        const data = await response.json() as Resolution
        if (!controller.signal.aborted) setResult({ key, data })
      } catch {
        if (!controller.signal.aborted) setResult({ key, error: true })
      }
    }, 100)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [drawerOpen, isHydrated, items, key])

  const lines = new Map(data?.lines.map(line => [line.variantId, line]))
  const ready = Boolean(data?.summary.allLinesEligible)
  return <dialog ref={dialog} id="store-cart-drawer" className="evx-cart-drawer" aria-labelledby="evx-cart-title"
    onCancel={event => { event.preventDefault(); closeDrawer() }}
    onClick={event => { if (event.target === event.currentTarget) closeDrawer() }}>
    <div className="evx-cart-panel">
      <header className="evx-cart-head">
        <div><p className="section-index">Evo Store</p><h2 id="evx-cart-title">Your cart ({itemCount})</h2></div>
        <button ref={closeButton} type="button" className="evx-cart-close" aria-label="Close cart" onClick={closeDrawer}>×</button>
      </header>
      <section className="evx-cart-items" aria-label="Shopping cart items" aria-busy={!isHydrated || (items.length > 0 && !current)}>
        {storageError && <p role="status">{storageError}</p>}
        {!isHydrated ? <p>Loading cart…</p> : items.length === 0 ? <div className="evx-cart-empty"><h3>Your cart is empty.</h3><p>Explore essentials made with intention.</p><Link href="/store" className="button button-primary" onClick={closeDrawer}>Explore Evo Store</Link></div> : <>
          {current?.error && <div role="alert"><p>Could not refresh prices and availability. Your items are still saved.</p><button type="button" className="button button-secondary" onClick={() => setRetry(n => n + 1)}>Retry</button></div>}
          {items.map(item => {
            const line = lines.get(item.variant_id)
            const name = line?.product?.name ?? 'Store item'
            return <article key={item.variant_id} className="evx-cart-item">
              <div className="evx-cart-thumb">{line?.image ?
                // Signed Storage image URLs are generated at runtime.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={line.image.url} alt={line.image.alt}/> : <span>Evo Store</span>}</div>
              <div className="evx-cart-info">
                <h3>{line?.product ? <Link href={'/store/' + encodeURIComponent(line.product.slug)} onClick={closeDrawer}>{name}</Link> : name}</h3>
                <p>{[line?.size, line?.color].filter(Boolean).join(' / ')}</p>
                <strong>{line?.lineTotal?.formatted ?? line?.price?.formatted ?? '—'}</strong>
                <p>{!line ? (current?.error ? 'Price unavailable' : 'Refreshing…') : !line.product ? 'No longer available' : !line.price ? 'Unavailable in selected currency' : line.availability === 'out_of_stock' ? 'Sold out' : !line.isEligible ? 'Currently unavailable' : 'In stock'}</p>
                <div className="evx-cart-controls">
                  <div className="evx-cart-stepper">
                    <button type="button" aria-label={'Decrease quantity for ' + name} disabled={item.quantity <= 1} onClick={() => setQuantity(item.variant_id, item.quantity - 1)}>−</button>
                    <span aria-label={'Quantity ' + item.quantity}>{item.quantity}</span>
                    <button type="button" aria-label={'Increase quantity for ' + name} disabled={!line?.isEligible || item.quantity >= STORE_CART_MAX_QUANTITY} onClick={() => setQuantity(item.variant_id, item.quantity + 1)}>+</button>
                  </div>
                  <button className="evx-cart-remove" type="button" onClick={() => { removeItem(item.variant_id); closeButton.current?.focus() }}>Remove</button>
                </div>
              </div>
            </article>
          })}
        </>}
      </section>
      {items.length > 0 && <footer className="evx-cart-footer">
        <div className="evx-cart-total"><span>Subtotal</span><strong>{data?.summary.subtotal.formatted ?? '—'}</strong></div>
        <p>Shipping and applicable taxes calculated at checkout. Prices and stock are rechecked there.</p>
        {data?.summary.hasUnavailableLines && <p role="status">Review unavailable items before checkout.</p>}
        {ready ? <Link className="button button-primary" href="/store/checkout" onClick={closeDrawer}>Proceed to checkout →</Link> : <button className="button button-primary" type="button" disabled>Proceed to checkout →</button>}
        <Link className="button button-secondary" href="/store/cart" onClick={closeDrawer}>View shopping cart</Link>
        <button type="button" className="evx-cart-remove" onClick={closeDrawer}>Continue shopping</button>
      </footer>}
    </div>
  </dialog>
}
