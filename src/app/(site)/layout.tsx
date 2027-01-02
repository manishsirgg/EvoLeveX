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
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'

async function getNewsletterSubscriberState(): Promise<boolean | null> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const email = user?.email?.trim().toLowerCase()
    if (!email) return null
    const { data, error } = await createServiceRoleClient()
      .from('evo_newsletter_subscribers')
      .select('id')
      .eq('email', email)
      .eq('status', 'confirmed')
      .is('unsubscribed_at', null)
      .eq('provider_suppression_pending', false)
      .is('provider_suppression_reason', null)
      .maybeSingle()
    return !error && Boolean(data)
  } catch {
    return null
  }
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [currency, newsletterSubscriber] = await Promise.all([
    getCurrencyPreference(),
    getNewsletterSubscriberState(),
  ])
  return (
    <StoreCartProvider><div className="site-shell experience-v2">
      <a className="site-skip-link" href="#site-content">Skip to content</a>
      <SiteHeader />
      <div className="experience-workspace"><ExperienceSidebar/><div id="site-content" tabIndex={-1}>{children}<NewsletterPlacement/></div></div>
      <SiteFooter />
      <FloatingActions />
      <MobileTabBar />
      <NewsletterPopup knownSubscriber={newsletterSubscriber} />
    </div><StoreCartDrawer currency={currency}/></StoreCartProvider>
  )
}
