import Link from 'next/link'

import { LogoutButton } from '@/app/account/logout-button'
import { requireAdmin } from '@/lib/admin-auth'
import { AdminNav } from './admin-nav'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin()

  return (
    <div className="admin-premium min-h-screen bg-[#090a0a] text-zinc-100">
      <header className="admin-topbar sticky top-0 z-40 border-b border-white/10 bg-[#0b0c0d]/95 backdrop-blur-xl">
        <div className="admin-topbar-inner mx-auto flex max-w-[120rem] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/admin" className="admin-brand inline-flex items-center gap-3 font-bold tracking-[0.16em] text-white">
            <span className="admin-brand-mark" aria-hidden="true">E</span>
            <span>EvoLeveX <span className="text-amber-300">Admin</span><small className="admin-brand-caption">CONTROL CENTRE</small></span>
          </Link>
          <div className="flex items-center gap-3 text-xs sm:gap-5">
            <span className="hidden max-w-56 truncate text-zinc-500 md:inline">{user.email ?? 'Administrator'}</span>
            <Link href="/account" className="admin-top-link">Account</Link>
            <Link href="/" className="admin-top-link">Public site <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </header>
      <div className="admin-shell mx-auto grid max-w-[120rem] gap-5 px-3 py-4 sm:px-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8 lg:px-7 lg:py-7 xl:px-9">
        <aside className="admin-sidebar min-w-0">
          <div className="admin-sidebar-inner">
            <div className="admin-sidebar-heading"><span>WORKSPACE</span><span className="admin-online-dot" /> <span>SECURE</span></div>
            <AdminNav />
            <div className="admin-sidebar-logout"><LogoutButton compact /></div>
          </div>
        </aside>
        <main className="admin-main min-w-0" id="admin-main"><div className="admin-content">{children}</div></main>
      </div>
    </div>
  )
}
