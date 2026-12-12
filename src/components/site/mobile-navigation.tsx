'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { HomeIcon } from './home-icon'
import { isModulePath } from './navigation-state'

import { ecosystemLinks } from './site-links'
import { CurrencySwitcher } from './currency-switcher'
import type { SupportedCurrency } from '@/lib/currency'
import { StoreCartIndicator } from '@/components/store/store-cart-indicator'

type MobileNavigationProps = {
  currency: SupportedCurrency
  isSignedIn: boolean
  unreadNotificationCount: number
}

export function MobileNavigation({ currency, isSignedIn, unreadNotificationCount }: MobileNavigationProps) {
  const pathname = usePathname()
  const [openPath, setOpenPath] = useState<string | null>(null)
  const isOpen = openPath === pathname && openPath !== null
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!isOpen) return
    const outside = (event: PointerEvent) => { if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpenPath(null) }
    const desktop = window.matchMedia('(min-width: 1281px)')
    const resize = () => { if (desktop.matches) setOpenPath(null) }
    document.addEventListener('pointerdown', outside)
    desktop.addEventListener('change', resize)
    return () => { document.removeEventListener('pointerdown', outside); desktop.removeEventListener('change', resize) }
  }, [isOpen])
  const triggerRef = useRef<HTMLButtonElement>(null)

  return (
    <div ref={rootRef} className="site-mobile-nav" onKeyDown={event => { if (event.key === "Escape" && isOpen) { event.preventDefault(); setOpenPath(null); triggerRef.current?.focus() } }}>
      <button
        ref={triggerRef}
        type="button"
        className="site-menu-trigger"
        aria-expanded={isOpen}
        aria-controls="mobile-site-navigation"
        onClick={() => setOpenPath(isOpen ? null : pathname)}
      >
        <span className="sr-only">{isOpen ? 'Close' : 'Open'} navigation menu</span>
        <span aria-hidden="true" className="site-menu-icon">
          <i />
          <i />
        </span>
      </button>

      {
        <nav hidden={!isOpen} id="mobile-site-navigation" aria-label="Mobile navigation" className="site-mobile-panel">
          <div className="site-mobile-links">
            <Link href="/search" onClick={()=>setOpenPath(null)}><span>Search EvoLeveX</span><span aria-hidden="true">↗</span></Link>
            <StoreCartIndicator mobile onNavigate={() => setOpenPath(null)} />
            {ecosystemLinks.map((link) => (
              <Link key={link.href} href={link.href} aria-current={isModulePath(pathname, link.href) ? (pathname === link.href ? 'page' : 'location') : undefined} onClick={() => setOpenPath(null)}><HomeIcon name={link.href.slice(1)} /><span>{link.label}</span><span aria-hidden="true" className="site-mobile-arrow">↗</span></Link>
            ))}
          </div>
          <CurrencySwitcher currency={currency} mobile />
          <div className="site-mobile-account">
            {isSignedIn ? (
              <>
                <Link className="button button-secondary" href="/account/notifications" onClick={() => setOpenPath(null)}>
                  Notifications{unreadNotificationCount > 0 ? ` (${unreadNotificationCount > 99 ? '99+' : unreadNotificationCount})` : ''}
                </Link>
                <Link className="button button-primary" href="/account" onClick={() => setOpenPath(null)}>View account</Link>
              </>
            ) : (
              <>
                <Link className="button button-secondary" href="/auth/login" onClick={() => setOpenPath(null)}>Sign in</Link>
                <Link className="button button-primary" href="/auth/register" onClick={() => setOpenPath(null)}>Join EvoLeveX</Link>
              </>
            )}
          </div>
        </nav>
      }
    </div>
  )
}
