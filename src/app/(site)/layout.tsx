import { NewsletterPlacement } from '@/components/site/newsletter-placement'
import { NewsletterPopup } from '@/components/site/newsletter-popup'
import { ExperienceSidebar } from '@/components/site/experience-sidebar'
import { MobileTabBar } from '@/components/site/mobile-tab-bar'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'
import { FloatingActions } from '@/components/site/floating-actions'
import { StoreCartProvider } from '@/components/store/store-cart-provider'

import { StoreCartDrawer } from '@/components/store/store-cart-drawer'
import { getCurrencyPreference } from '@/lib/currency-preference'

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const currency = await getCurrencyPreference()
  return (
    <StoreCartProvider><div className="site-shell experience-v2">
      <a className="site-skip-link" href="#site-content">Skip to content</a>
      <SiteHeader />
      <div className="experience-workspace"><ExperienceSidebar/><div id="site-content" tabIndex={-1}>{children}<NewsletterPlacement/></div></div>
      <SiteFooter />
      <FloatingActions />
      <MobileTabBar />
      <NewsletterPopup />
    </div><StoreCartDrawer currency={currency}/></StoreCartProvider>
  )
}
