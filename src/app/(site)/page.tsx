import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArticleCard } from '@/components/daily/article-card'
import { FeaturedArticle } from '@/components/daily/featured-article'
import { VideoCard } from '@/components/tv/video-card'
import { CircleDiscussionCard } from '@/components/circle/discussion-card'
import { StorefrontProductCard } from '@/components/store/storefront-product-card'
import { getDailyLandingData } from '@/lib/daily'
import { getTvLandingData } from '@/lib/tv'
import { getPublicCircleDiscussions } from '@/lib/circle'
import { getPublicVaultCatalog } from '@/lib/vault'
import { getPublicStoreCatalog } from '@/lib/storefront'
import { getCurrencyPreference } from '@/lib/currency-preference'
import { createClient } from '@/lib/supabase/server'
import { formatMoney } from '@/lib/currency'
import { resolveStorefrontPrice } from '@/lib/fx/storefront-price'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  alternates: { canonical: '/' },
  openGraph: { title: 'EvoLeveX — Evolve. Elevate. Excel.', description: 'Men’s performance and life strategy: intelligence, tools and community for deliberate growth.', url: '/', type: 'website', siteName: 'EvoLeveX' },
  twitter: { card: 'summary', title: 'EvoLeveX — Evolve. Elevate. Excel.', description: 'Men’s performance and life strategy.' },
}


const areas = [
  { href: '/daily', number: '01', title: 'Evo Daily', copy: 'Daily intelligence, strategy and practical insights for purposeful progress.' },
  { href: '/tv', number: '02', title: 'Evo TV', copy: 'Video-led ideas, analysis and perspective built to drive transformation.' },
  { href: '/circle', number: '03', title: 'Evo Circle', copy: 'A focused community for ambitious men to exchange ideas and move forward.' },
  { href: '/vault', number: '04', title: 'Evo Vault', copy: 'A curated library of books, guides and courses for deeper development.' },
  { href: '/store', number: '05', title: 'Evo Store', copy: 'Purposeful EvoLeveX merchandise and products, selected with intention.' },
]

const disciplines = [
  'Psychology & Mindset', 'Dating & Relationships', 'Discipline & Focus', 'Body & Performance',
  'Style & Grooming', 'Social Dynamics', 'Wealth & Finance', 'Life Strategy',
]

async function sectionData<T>(load: () => Promise<T>): Promise<T | null> {
  try { return await load() } catch { return null }
}

function FeedSection({ id, label, title, href, empty, children, error }: { id: string; label: string; title: string; href: string; empty: string; children?: ReactNode; error?: boolean }) {
  return <section className="home-feed-section" aria-labelledby={id}>
    <header className="home-feed-heading"><div><p className="section-index">{label}</p><h2 id={id}>{title}</h2></div><Link href={href} className="home-feed-link">Explore {label} <span aria-hidden="true">↗</span></Link></header>
    {error ? <p className="home-feed-empty">This section is temporarily unavailable. Explore the module or return shortly.</p> : children ?? <p className="home-feed-empty">{empty}</p>}
  </section>
}

const disciplineSlugs = ['psychology','dating-relationships','discipline-focus','body-performance','style-grooming','social-dynamics','wealth-finance','life-strategy']

export default async function HomePage() {
  const [daily, tv, circle, vault, store, member] = await Promise.all([
    sectionData(() => getDailyLandingData(undefined, 1, 4)),
    sectionData(() => getTvLandingData(undefined, 1, 4)),
    sectionData(() => getPublicCircleDiscussions(1, undefined, 3)),
    sectionData(async () => {
      const [catalog, currency] = await Promise.all([getPublicVaultCatalog(4), getCurrencyPreference()])
      const products = await Promise.all(catalog.products.map(async product => {
        const price = await resolveStorefrontPrice({baseAmount: product.price, baseCurrency: product.currency, selectedCurrency: currency})
        return {...product, formattedPrice: formatMoney(price.amount, price.currency)}
      }))
      return {...catalog, products}
    }),
    sectionData(async () => getPublicStoreCatalog(await getCurrencyPreference(), undefined, 4)),
    sectionData(async () => { const client = await createClient(); const {data} = await client.auth.getUser(); return Boolean(data.user) }),
  ])
  const featured = daily && !daily.hasError ? daily.featuredArticle ?? daily.articles[0] : null
  const latestArticles = daily?.articles.filter(article => article.id !== featured?.id).slice(0, 3) ?? []
  const memberHref = member ? '/account' : '/auth/register'
  const memberLabel = member ? 'Your account' : 'Join EvoLeveX free'
  return (
    <main>
      <section className="home-hero home-discovery-hero" aria-labelledby="home-title">
        <div className="hero-rule" aria-hidden="true"><span>01</span><i /></div>
        <p className="section-kicker">Men&apos;s performance &amp; life strategy</p>
        <h1 id="home-title">Become the man you are capable of being.</h1>
        <p className="hero-tagline">Evolve. Elevate. Excel.</p>
        <p className="hero-copy">Intelligence, tools and community for men committed to deliberate growth—and a life built at a higher standard.</p>
        <div className="hero-actions">
          <Link href="/daily" className="button button-primary">Explore Evo Daily <span aria-hidden="true">↗</span></Link>
          <Link href={memberHref} className="button button-secondary">{memberLabel}</Link>
        </div>
        <p className="hero-manifesto">Think clearly <span>·</span> Act deliberately <span>·</span> Become more</p>
      </section>

      <section className="home-ecosystem home-discovery-nav" aria-labelledby="ecosystem-heading">
        <h2 id="ecosystem-heading" className="sr-only">Explore the EvoLeveX ecosystem</h2>
        <div className="ecosystem-grid">
          {areas.map((area) => (
            <Link href={area.href} key={area.href} className="ecosystem-card">
              <span>{area.number}</span>
              <h3>{area.title}</h3>
              <p>{area.copy}</p>
            </Link>
          ))}
        </div>
      </section>

      <FeedSection id="home-daily" label="Evo Daily" title="Latest intelligence" href="/daily" empty="New perspectives are being prepared." error={!daily || daily.hasError}>
        {featured || latestArticles.length ? <>
          {featured && <FeaturedArticle article={featured} />}
          {latestArticles.length > 0 && <div className="article-grid home-feed-grid">{latestArticles.map(article => <ArticleCard key={article.id} article={article} />)}</div>}
        </> : undefined}
      </FeedSection>
      <FeedSection id="home-tv" label="Evo TV" title="Watch. Learn. Evolve." href="/tv" empty="The next videos are being prepared." error={!tv || tv.hasError}>
        {tv?.videos.length ? <div className="tv-video-grid home-feed-grid">{tv.videos.map(video => <VideoCard key={video.id} video={video} />)}</div> : undefined}
      </FeedSection>
      <FeedSection id="home-circle" label="Evo Circle" title="Conversations that matter" href="/circle" empty="Start a meaningful conversation in Evo Circle." error={!circle || circle.hasError}>
        {circle?.discussions.length ? <div className="circle-discussion-list">{circle.discussions.map(discussion => <CircleDiscussionCard key={discussion.id} discussion={discussion} />)}</div> : undefined}
      </FeedSection>
      <FeedSection id="home-vault" label="Evo Vault" title="Tools for deeper evolution" href="/vault" empty="The next resources are being curated." error={!vault || vault.hasError}>
        {vault?.products.length ? <div className="home-product-grid">{vault.products.map(product => <article className="home-resource" key={product.id}>
          <Link href={`/vault/${encodeURIComponent(product.slug)}`} className="home-resource-cover" aria-label={`View ${product.name}`}>
            {product.coverImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.coverImageUrl} alt="" loading="lazy" width="300" height="420" />
            ) : <span>Evo Vault</span>}
          </Link>
          <div className="home-resource-copy"><p className="section-index">{product.category?.name ?? 'Book'}</p><h3><Link href={`/vault/${encodeURIComponent(product.slug)}`}>{product.name}</Link></h3><p>{product.shortDescription}</p><strong>{product.formattedPrice}</strong></div>
        </article>)}</div> : undefined}
      </FeedSection>
      <FeedSection id="home-store" label="Evo Store" title="Made with intention" href="/store" empty="Our merchandise collection is being prepared. Explore the Store for updates." error={!store || store.hasError}>
        {store?.products.length ? <div className="store-grid home-product-grid">{store.products.map(product => <StorefrontProductCard key={product.id} product={product} />)}</div> : undefined}
      </FeedSection>

      <section className="home-disciplines" aria-labelledby="disciplines-heading">
        <div>
          <p className="section-index">03 / The disciplines</p>
          <h2 id="disciplines-heading">Master the areas<br />that shape a man.</h2>
        </div>
        <ol>
          {disciplines.map((discipline, index) => (
            <li key={discipline}><span>{String(index + 1).padStart(2, '0')}</span><Link href={daily?.categories.some(category => category.slug === disciplineSlugs[index]) ? `/daily?category=${disciplineSlugs[index]}` : '/daily'}>{discipline}</Link></li>
          ))}
        </ol>
      </section>

      <section className="home-cta" aria-labelledby="cta-heading">
        <p className="section-kicker">Your next level is built</p>
        <h2 id="cta-heading">Evolution is not an event.<br />It is a practice.</h2>
        <Link href={memberHref} className="button button-dark">{memberLabel} <span aria-hidden="true">↗</span></Link>
      </section>
    </main>
  )
}
