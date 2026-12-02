'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'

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
  const [isOpen, setIsOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)

  return (
    <div className="site-mobile-nav" onKeyDown={event => { if (event.key === "Escape" && isOpen) { event.preventDefault(); setIsOpen(false); triggerRef.current?.focus() } }}>
      <button
        ref={triggerRef}
        type="button"
        className="site-menu-trigger"
        aria-expanded={isOpen}
        aria-controls="mobile-site-navigation"
        onClick={() => setIsOpen((current) => !current)}
      >
        <span className="sr-only">{isOpen ? 'Close' : 'Open'} navigation menu</span>
        <span aria-hidden="true" className="site-menu-icon">
          <i />
          <i />
        </span>
      </button>

      {isOpen ? (
        <nav id="mobile-site-navigation" aria-label="Mobile navigation" className="site-mobile-panel">
          <div className="site-mobile-links">
            <StoreCartIndicator mobile onNavigate={() => setIsOpen(false)} />
            {ecosystemLinks.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setIsOpen(false)}>{link.label}</Link>
            ))}
          </div>
          <CurrencySwitcher currency={currency} mobile />
          <div className="site-mobile-account">
            {isSignedIn ? (
              <>
                <Link className="button button-secondary" href="/account/notifications" onClick={() => setIsOpen(false)}>
                  Notifications{unreadNotificationCount > 0 ? ` (${unreadNotificationCount > 99 ? '99+' : unreadNotificationCount})` : ''}
                </Link>
                <Link className="button button-primary" href="/account" onClick={() => setIsOpen(false)}>View account</Link>
              </>
            ) : (
              <>
                <Link className="button button-secondary" href="/auth/login" onClick={() => setIsOpen(false)}>Sign in</Link>
                <Link className="button button-primary" href="/auth/register" onClick={() => setIsOpen(false)}>Join EvoLeveX</Link>
              </>
            )}
          </div>
        </nav>
      ) : null}
    </div>
  )
}
