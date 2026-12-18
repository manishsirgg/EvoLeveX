import Link from 'next/link'
import Image from 'next/image'
import { redirect } from 'next/navigation'

import { getAdminSession } from '@/lib/admin-auth'
import { AccountNav } from './account-nav'
import { LogoutButton } from './logout-button'

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = await getAdminSession()

  if (!user) redirect('/auth/login')

  return (
    <main className="member-premium min-h-screen flex-1 bg-zinc-950 text-zinc-100">
      <header className="member-topbar border-b border-white/10 bg-black/20">
        <div className="mx-auto flex max-w-[104rem] items-center justify-between px-5 py-5 sm:px-8 lg:px-10">
          <Link href="/" aria-label="EvoLeVeX home" className="member-brand text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300">
            <Image src="/brand/evolevex-logo.webp" width={48} height={36} alt="" unoptimized className="auth-brand-icon" />
            <span>EvoLeVeX <small>MEMBER SPACE</small></span>
          </Link>
          <Link href="/" className="member-return">Explore EvoLeVeX <span aria-hidden="true">↗</span></Link>
        </div>
      </header>

      <div className="member-shell mx-auto grid max-w-[104rem] gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:px-10 lg:py-10">
        <aside className="member-sidebar min-w-0">
          <div className="member-sidebar-heading">
            <span>YOUR WORKSPACE</span>
            <span className="member-sidebar-dot" aria-hidden="true" />
          </div>
          <AccountNav showAdmin={isAdmin} />
          <div className="member-sidebar-logout">
            <LogoutButton compact />
          </div>
        </aside>
        <div className="member-content min-w-0">{children}</div>
        <div className="member-mobile-logout lg:hidden"><LogoutButton compact /></div>
      </div>
    </main>
  )
}
