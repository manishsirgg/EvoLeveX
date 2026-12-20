'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const groups = [
  {
    label: 'Overview',
    links: [{ href: '/admin', label: 'Dashboard', icon: '⌂' }],
  },
  {
    label: 'Publishing',
    links: [
      { href: '/admin/daily', label: 'Evo Daily', icon: '▤' },
      { href: '/admin/tv', label: 'Evo TV', icon: '▷' },
      { href: '/admin/newsletter', label: 'Newsletter', icon: '✉' },
    ],
  },
  {
    label: 'Community & library',
    links: [
      { href: '/admin/circle', label: 'Evo Circle', icon: '◉' },
      { href: '/admin/vault', label: 'Evo Vault', icon: '▣' },
      { href: '/admin/reviews', label: 'Product reviews', icon: '★' },
    ],
  },
  {
    label: 'Commerce',
    links: [
      { href: '/admin/store', label: 'Evo Store', icon: '◇' },
      { href: '/admin/store/support', label: 'Order Support', icon: '↗' },
      { href: '/admin/payments/webhooks', label: 'Payments & webhooks', icon: '⌁' },
      { href: '/admin/commerce/tax', label: 'Tax & invoicing', icon: '▧' },
    ],
  },
]

function isActive(pathname: string, href: string) {
  if (href === '/admin') return pathname === href
  if (href === '/admin/store') return pathname.startsWith(href) && !pathname.startsWith('/admin/store/support')
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function AdminNav() {
  const pathname = usePathname()

  return (
    <nav aria-label="Admin navigation" className="admin-navigation">
      {groups.map((group) => (
        <div className="admin-nav-group" key={group.label}>
          <p className="admin-nav-label">{group.label}</p>
          <div className="admin-nav-items">
            {group.links.map((link) => {
              const active = isActive(pathname, link.href)
              return (
                <Link key={link.href} href={link.href} aria-current={active ? 'page' : undefined}
                  className={`admin-nav-link${active ? ' is-active' : ''}`}>
                  <span className="admin-nav-icon" aria-hidden="true">{link.icon}</span>
                  <span>{link.label}</span>
                  {active && <span className="admin-nav-indicator" aria-hidden="true" />}
                </Link>
              )
            })}
          </div>
        </div>
      ))}
      <div className="admin-nav-coming"><span>COMING LATER</span><p>More workspace tools are on the way.</p></div>
    </nav>
  )
}
