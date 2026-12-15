import {NewsletterForm} from '@/components/site/newsletter-form'
import {DiscoveryArt} from '@/components/site/discovery-art'
import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import type { ReactNode } from 'react'
import { ArticleCard } from '@/components/daily/article-card'
import { ArticleImage } from '@/components/daily/article-image'
import { ArticleMeta } from '@/components/daily/article-meta'
import { FeaturedCarousel, type FeaturedSlide } from '@/components/site/featured-carousel'
import { HomeIcon } from '@/components/site/home-icon'
import { socialLinks } from '@/lib/social-links'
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
  openGraph: { title: 'EvoLeveX — Evolve. Elevate. Excel.', description: 'Men’s performance and life strategy: intelligence, tools and community for deliberate growth.', url: '/', type: 'website', siteName: 'EvoLeveX', images: [{ url: 'https://www.evolevex.com/brand/evolevex-social-logo.png', width: 1200, height: 1200, type: 'image/png', alt: 'EvoLeveX logo' }] },
  twitter: { card: 'summary', title: 'EvoLeveX — Evolve. Elevate. Excel.', description: 'Men’s performance and life strategy.', images: ['https://www.evolevex.com/brand/evolevex-social-logo.png'] },
}


const areas = [
  { href: '/daily', number: '01', title: 'Evo Daily', copy: 'Daily intelligence, strategy and practical insights for purposeful progress.' },
  { href: '/tv', number: '02', title: 'Evo TV', copy: 'Video-led ideas, analysis and perspective built to drive transformation.' },
  { href: '/circle', number: '03', title: 'Evo Circle', copy: 'A focused community for ambitious men to exchange ideas and move forward.' },
  { href: '/vault', number: '04', title: 'Evo Vault', copy: 'A curated library of books, guides and courses for deeper development.' },
  { href: '/store', number: '05', title: 'Evo Store', copy: 'Purposeful EvoLeveX merchandise and products, selected with intention.' },
]

const disciplineDescriptions = ['Understand your mind','Build genuine connections','Master your attention','Train for a stronger life','Present yourself with intention','Navigate people with confidence','Build financial resilience','Live with direction']
const disciplines = [
  'Psychology & Mindset', 'Dating & Relationships', 'Discipline & Focus', 'Body & Performance',
  'Style & Grooming', 'Social Dynamics', 'Wealth & Finance', 'Life Strategy',
]

async function sectionData<T>(load: () => Promise<T>): Promise<T | null> {
  try { return await load() } catch { return null }
}

function FeedSection({ id, label, title, href, empty, children, error }: { id: string; label: string; title: string; href: string; empty: ReactNode; children?: ReactNode; error?: boolean }) {
  return <section className="home-feed-section experience-feed" data-module={href.slice(1)} aria-labelledby={id}>
    <header className="home-feed-heading"><div className="experience-feed-title"><span className="experience-feed-icon"><HomeIcon name={href.slice(1)}/></span><div><p className="section-index">{label}</p><h2 id={id}><Link href={href}>{title}</Link></h2></div></div><Link href={href} className="home-feed-link">Explore {label} <span aria-hidden="true">↗</span></Link></header>
    {error ? <p className="home-feed-empty">This section is temporarily unavailable. Explore the module or return shortly.</p> : children ?? empty}
  </section>
}

function PromoPanel({ icon, title, copy, href, action }: { icon: string; title: string; copy: string; href: string; action: string }) {
  return <div className="home-promo"><div className="home-promo-symbol"><DiscoveryArt name={icon}/></div><div><p className="section-index">Discover more</p><h3>{title}</h3><p>{copy}</p><Link className="button button-secondary" href={href}>{action} <span aria-hidden="true">↗</span></Link></div></div>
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
  const latestVideo = tv && !tv.hasError ? tv.videos[0] ?? tv.featuredVideo : null
  const latestArticles = daily?.articles.filter(article => article.id !== featured?.id).slice(0, 3) ?? []
  const slides:FeaturedSlide[]=[]
  if(featured?.featured_image_url)slides.push({id:'daily-'+featured.id,title:featured.title,label:'Featured · Evo Daily',copy:featured.excerpt??null,image:featured.featured_image_url,href:'/daily/'+encodeURIComponent(featured.slug),action:'Read full article'})
  if(latestVideo?.thumbnailUrl)slides.push({id:'tv-'+latestVideo.id,title:latestVideo.title,label:'Latest · Evo TV',copy:null,image:latestVideo.thumbnailUrl,href:'/tv/'+encodeURIComponent(latestVideo.slug),action:'Watch video'})
  for(const article of latestArticles){if(slides.length>=3)break;if(article.featured_image_url)slides.push({id:'daily-'+article.id,title:article.title,label:'Discover · Evo Daily',copy:article.excerpt??null,image:article.featured_image_url,href:'/daily/'+encodeURIComponent(article.slug),action:'Read full article'})}
  const memberHref = member ? '/account' : '/auth/register'
  const memberLabel = member ? 'Your account' : 'Join EvoLeveX free'
  return (
    <main className="premium-home experience-home">
      <div className="experience-lead-grid">
      <FeaturedCarousel slides={slides} intro={<section className="home-hero home-discovery-hero experience-cinematic" aria-labelledby="home-title">
        <div className="home-hero-content">
        <p className="section-kicker">Men&apos;s performance &amp; life strategy</p>
        <h1 id="home-title">Become the man you are capable of being.</h1>
        <p className="hero-tagline">Evolve. Elevate. Excel.</p>
        <p className="hero-copy">Intelligence, tools and community for men committed to deliberate growth—and a life built at a higher standard.</p>
        <div className="hero-actions">
          <Link href="/daily" className="button button-primary">Explore Evo Daily <span aria-hidden="true">↗</span></Link>
          <Link href={memberHref} className="button button-secondary">{memberLabel}</Link>
        </div>
        <p className="hero-manifesto">Think clearly <span>·</span> Act deliberately <span>·</span> Become more</p>
        </div>
        <div className="home-hero-cinematic"><Image src="/brand/evolevex-hero-v2.webp" alt="" width={1600} height={800} sizes="(max-width: 760px) 100vw, (max-width: 1280px) 72vw, 960px" preload className="home-hero-photo" /><span className="home-hero-photo-caption" aria-hidden="true">THE WORK OF BECOMING MORE</span></div>
      </section>}/>

      <aside className="experience-quick-rail" aria-label="Explore the ecosystem">
       {areas.filter(area=>area.href!=='/daily').map(area=><Link key={area.href} href={area.href} className="experience-rail-card"><span className="experience-rail-art" aria-hidden="true">{area.href==='/tv'&&latestVideo?.thumbnailUrl?<ArticleImage src={latestVideo.thumbnailUrl} alt=""/>:area.href==='/vault'&&vault?.products[0]?.coverImageUrl?<ArticleImage src={vault.products[0].coverImageUrl} alt=""/>:<DiscoveryArt name={area.href.slice(1)}/>}</span><div className="experience-rail-copy"><h2>{area.title}</h2><p>{area.copy}</p><span>Explore →</span></div></Link>)}
      </aside>
      </div>
      <section className="experience-briefing" aria-label="Featured intelligence">
        {featured&&<article className="experience-brief-card"><p className="section-index">Featured article</p><Link href={'/daily/'+encodeURIComponent(featured.slug)}><ArticleImage src={featured.featured_image_url} alt=""/><h2>{featured.title}</h2></Link><ArticleMeta publishedAt={featured.published_at} readTime={featured.read_time_minutes}/></article>}
        {latestVideo&&<article className="experience-brief-card"><p className="section-index">Latest video</p><VideoCard video={latestVideo}/></article>}
        <section className="experience-brief-card"><p className="section-index">From the community</p><h2><Link href="/circle">Ideas are stronger together.</Link></h2>{circle&&!circle.hasError&&circle.discussions.length>0?<ul>{circle.discussions.map(d=><li key={d.id}><Link href={'/circle/discussion/'+encodeURIComponent(d.slug)}>{d.title} →</Link></li>)}</ul>:<p>Explore Evo Circle and bring your perspective.</p>}<Link className="home-feed-link" href="/circle">Explore discussions →</Link></section>
      </section>
      <section className="home-ecosystem home-discovery-nav" aria-labelledby="ecosystem-heading">
        <h2 id="ecosystem-heading" className="sr-only">Explore the EvoLeveX ecosystem</h2>
        <div className="ecosystem-grid">
          {areas.map((area) => (
            <Link href={area.href} key={area.href} className="ecosystem-card">
              <div className="home-module-top"><HomeIcon name={area.href.slice(1)} /><span>{area.number}</span></div>
              <h3>{area.title}</h3>
              <p>{area.copy}</p><span className="home-module-arrow" aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="home-disciplines home-discipline-discovery" aria-labelledby="disciplines-heading">
        <div>
          <p className="section-index">03 / The disciplines</p>
          <h2 id="disciplines-heading">Explore by category.</h2>
        </div>
        <ol>
          {disciplines.map((discipline, index) => {
 const slug=disciplineSlugs[index]
 const category=daily?.categories.find(c=>c.slug===slug)
 
 return <li key={discipline}><Link className="experience-category-card" href={category?`/daily?category=${encodeURIComponent(slug)}`:'/daily'}><span className="experience-category-art"><DiscoveryArt name={slug}/></span><span className="experience-category-copy"><strong>{category?.name??discipline}</strong><small>{disciplineDescriptions[index]}</small><span>Explore →</span></span></Link></li>
 })}
        </ol>
      </section>

      <FeedSection id="home-daily" label="Evo Daily" title="Latest intelligence" href="/daily" empty={<PromoPanel icon="daily" title="Ideas worth acting on." copy="Explore practical perspectives on the disciplines of deliberate growth." href="/daily" action="Explore the journal" />} error={!daily || daily.hasError}>
        {featured || latestArticles.length ? <div className={`home-editorial ${latestArticles.length ? 'home-editorial-with-more' : ''}`}>
          {featured && <article className="home-editorial-lead">
            <Link href={`/daily/${encodeURIComponent(featured.slug)}`} className="home-editorial-image" aria-label={`Read ${featured.title}`}><ArticleImage src={featured.featured_image_url} alt="" /></Link>
            <div className="home-editorial-copy"><p className="section-index">Featured / {featured.category?.name ?? 'Evo Daily'}</p><h3><Link href={`/daily/${encodeURIComponent(featured.slug)}`}>{featured.title}</Link></h3>{featured.excerpt && <p className="home-editorial-excerpt">{featured.excerpt}</p>}<ArticleMeta publishedAt={featured.published_at} readTime={featured.read_time_minutes} /><Link className="home-feed-link" href={`/daily/${encodeURIComponent(featured.slug)}`}>Read the article ↗</Link></div>
          </article>}
          {latestArticles.length > 0 && <div className={`home-editorial-more count-${latestArticles.length}`}>{latestArticles.map(article => <ArticleCard key={article.id} article={article} />)}</div>}
        </div> : undefined}
      </FeedSection>
      <FeedSection id="home-tv" label="Evo TV" title="Watch. Learn. Evolve." href="/tv" empty={<PromoPanel icon="tv" title="Watch. Reflect. Put it into practice." copy="While our on-site video library is being prepared, explore EvoLeveX videos on our official YouTube channel." href={socialLinks[0].href} action="Watch on YouTube" />} error={!tv || tv.hasError}>
        {tv?.videos.length ? <div className={`tv-video-grid home-feed-grid home-adaptive-grid count-${tv.videos.length}`}>{tv.videos.map(video => <VideoCard key={video.id} video={video} />)}</div> : undefined}
      </FeedSection>
      <FeedSection id="home-circle" label="Evo Circle" title="Conversations that matter" href="/circle" empty={<PromoPanel icon="circle" title="Start the conversation." copy="Share a thoughtful question or a lesson worth passing on." href="/circle" action="Explore the community" />} error={!circle || circle.hasError}>
        {circle?.discussions.length ? <div className="home-circle-panel"><div className="home-circle-list">{circle.discussions.map(discussion => <CircleDiscussionCard key={discussion.id} discussion={discussion} />)}</div><aside className="home-circle-invite"><DiscoveryArt name="circle"/><h3>Growth is a conversation.</h3><p>Bring your questions, experience and perspective.</p><Link className="button button-secondary" href={member ? '/circle/new' : '/auth/login?next=%2Fcircle%2Fnew'}>Start a discussion ↗</Link></aside></div> : undefined}
      </FeedSection>
      <FeedSection id="home-vault" label="Evo Vault" title="Tools for deeper evolution" href="/vault" empty={<PromoPanel icon="vault" title="Knowledge for the next level." copy="Our collection of practical books and resources is growing." href="/vault" action="Explore the Vault" />} error={!vault || vault.hasError}>
        {vault?.products.length ? <div className={`home-product-grid home-vault-adaptive count-${vault.products.length}`}>{vault.products.map(product => <article className="home-resource" key={product.id}>
          <Link href={`/vault/${encodeURIComponent(product.slug)}`} className="home-resource-cover" aria-label={`View ${product.name}`}>
            {product.coverImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.coverImageUrl} alt="" loading="lazy" width="300" height="420" />
            ) : <span>Evo Vault</span>}
          </Link>
          <div className="home-resource-copy"><p className="section-index">{product.category?.name ?? 'Book'}</p><h3><Link href={`/vault/${encodeURIComponent(product.slug)}`}>{product.name}</Link></h3><p>{product.shortDescription}</p><strong>{product.formattedPrice}</strong><Link className="home-feed-link" href={`/vault/${encodeURIComponent(product.slug)}`}>Explore book ↗</Link></div>
        </article>)}</div> : undefined}
      </FeedSection>
      <FeedSection id="home-store" label="Evo Store" title="Made with intention" href="/store" empty={<PromoPanel icon="store" title="The collection is coming." copy="Purposeful apparel and everyday essentials for men who value standards in every detail. Our merchandise collection is being prepared." href="/store" action="Explore Evo Store" />} error={!store || store.hasError}>
        {store?.products.length ? <div className={`store-grid home-product-grid home-adaptive-grid count-${store.products.length}`}>{store.products.map(product => <StorefrontProductCard key={product.id} product={product} />)}</div> : undefined}
      </FeedSection>

      <section className="mx-auto my-8 grid gap-6 border border-amber-300/20 bg-[#14181d] p-6 md:grid-cols-2" aria-label="Newsletter"><div><p className="section-index">Weekly intelligence</p><h2 className="mt-3 text-3xl font-bold">The Evolution Brief</h2><p className="mt-3 text-zinc-300">Sharper thinking. Stronger habits. Higher standards.</p></div><NewsletterForm source="homepage"/></section>
      <section className="home-cta" aria-labelledby="cta-heading">
        <p className="section-kicker">Your next level is built</p>
        <h2 id="cta-heading">Evolution is not an event.<br />It is a practice.</h2>
        <Link href={memberHref} className="button button-dark">{memberLabel} <span aria-hidden="true">↗</span></Link>
      </section>
    </main>
  )
}
