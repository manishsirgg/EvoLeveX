'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const accountLinks = [
  { href: '/account', label: 'Overview', icon: '◫' },
  { href: '/account/library', label: 'My Library', icon: '▤' },
  { href: '/account/orders', label: 'Orders', icon: '▣' },
  { href: '/account/addresses', label: 'Addresses', icon: '⌖' },
  { href: '/account/profile', label: 'Profile', icon: '◉' },
  { href: '/account/notifications', label: 'Notifications', icon: '♧' },
  { href: '/account/saved', label: 'Saved Articles', icon: '▧' },
  { href: '/account/saved-books', label: 'Saved Books', icon: '▤' },
  { href: '/account/saved-videos', label: 'Saved Videos', icon: '▷' },
  { href: '/account/saved-discussions', label: 'Saved Discussions', icon: '◎' },
  { href: '/account/newsletter', label: 'Newsletter', icon: '✉' },
  { href: '/account/security', label: 'Security', icon: '◇' },
]

export function AccountNav({ showAdmin = false }: { showAdmin?: boolean }) {
  const pathname = usePathname()

  return (
    <nav aria-label="Account navigation" className="member-navigation">
      {accountLinks.map((link) => {
        const isActive = pathname === link.href
          || (link.href !== '/account' && pathname.startsWith(`${link.href}/`))

        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive ? (pathname === link.href ? 'page' : 'location') : undefined}
            className={`member-nav-link ${isActive ? 'is-active' : ''}`}
          >
            <span className="member-nav-icon" aria-hidden="true">{link.icon}</span>
            <span>{link.label}</span>
            <span aria-hidden="true" className="member-nav-arrow">↗</span>
          </Link>
        )
      })}
      {showAdmin ? (
        <Link href="/admin" className="member-nav-link member-admin-link">
          <span className="member-nav-icon" aria-hidden="true">⌘</span>
          <span>Admin workspace</span>
          <span aria-hidden="true" className="member-nav-arrow">↗</span>
        </Link>
      ) : null}
    </nav>
  )
}
