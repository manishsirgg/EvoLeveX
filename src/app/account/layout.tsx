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
      <header className="border-b border-white/10 bg-black/20">
        <div className="mx-auto flex max-w-[104rem] items-center justify-between px-5 py-5 sm:px-8 lg:px-10">
          <Link href="/" aria-label="EvoLeveX home" className="member-brand text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300">
            <Image src="/brand/evolevex-logo.webp" width={48} height={36} alt="" unoptimized className="auth-brand-icon" />EvoLeveX
          </Link>
          <Link href="/" className="member-return">Explore EvoLeveX <span aria-hidden="true">↗</span></Link>
        </div>
      </header>

      <div className="member-shell mx-auto grid max-w-[104rem] gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:px-10 lg:py-12">
        <aside className="member-sidebar min-w-0 border-b border-white/10 pb-6 lg:border-b-0 lg:border-r lg:pr-6">
          <AccountNav showAdmin={isAdmin} />
          <div className="mt-4 hidden border-t border-white/10 pt-4 lg:block">
            <LogoutButton compact />
          </div>
        </aside>
        <div className="member-content min-w-0">{children}</div>
        <div className="lg:hidden"><LogoutButton compact /></div>
      </div>
    </main>
  )
}
