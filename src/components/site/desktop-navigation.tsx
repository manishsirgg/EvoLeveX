'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ecosystemLinks } from './site-links'
import { isModulePath } from './navigation-state'

export function DesktopNavigation() {
  const pathname = usePathname()
  return <nav aria-label="Primary navigation" className="site-desktop-nav">
    {ecosystemLinks.map(link => <Link key={link.href} href={link.href} aria-current={isModulePath(pathname, link.href) ? (pathname === link.href ? 'page' : 'location') : undefined}>{link.label}</Link>)}
  </nav>
}
