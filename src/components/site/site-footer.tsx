import Link from 'next/link'
import Image from 'next/image'
import { policyLinks } from '@/lib/public-trust-pages'

import { ecosystemLinks } from './site-links'
import { SocialLinks } from './social-links'

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div>
          <Link href="/" className="site-wordmark"><Image src="/brand/evolevex-logo.webp" alt="" width={48} height={36} className="site-brand-emblem" unoptimized /><span>EvoLeveX</span></Link>
          <p>Evolve. Elevate. Excel.</p>
          <p className="site-footer-positioning">Men&apos;s performance and life strategy. Intelligence, community and tools for deliberate growth.</p>
        </div>
        <nav aria-label="Footer navigation" className="site-footer-nav">
          {ecosystemLinks.map((link) => <Link key={link.href} href={link.href}>{link.label}</Link>)}
        </nav>
        <div className="site-footer-socials">
          <p id="footer-socials-label">Follow EvoLeveX</p>
          <SocialLinks labelledBy="footer-socials-label" />
        </div>
        <div className="site-footer-account">
          <p>Member access</p>
          <Link href="/auth/login">Sign in</Link>
          <Link href="/account">Account</Link>
        </div>
      </div>
      <nav aria-label="Legal and support" className="flex flex-wrap gap-x-5 gap-y-3 border-t border-white/10 py-5 text-sm text-zinc-300">
        {policyLinks.map(link => <Link key={link.href} href={link.href}>{link.label}</Link>)}
      </nav>
      <div className="site-footer-meta">
        <p>© {new Date().getFullYear()} EvoLeveX</p>
        <p>Built for deliberate evolution.</p>
      </div>
    </footer>
  )
}
