import {ModuleArt} from '@/components/site/module-art'
import {EcosystemDiscovery} from '@/components/site/ecosystem-discovery'
import type { Metadata } from 'next'

import { ArticleCard } from '@/components/daily/article-card'
import { CategoryNavigation } from '@/components/daily/category-navigation'
import { DailyEmptyState } from '@/components/daily/daily-empty-state'
import { DailyPagination } from '@/components/daily/daily-pagination'
import { FeaturedArticle } from '@/components/daily/featured-article'
import { getDailyLandingData } from '@/lib/daily'

export const metadata: Metadata = {
  title: 'Evo Daily',
  alternates: { canonical: '/daily' },
  description: 'Daily intelligence, strategy and practical insights for men committed to progress.',
  openGraph: {
    title: 'Evo Daily | EvoLeveX',
    description: 'Daily intelligence, strategy and practical insights for men committed to progress.',
    type: 'website',
    url: '/daily',
  },
}

type DailyPageProps = { searchParams: Promise<{ category?: string | string[], page?: string | string[] }> }

function parsePage(value: string | string[] | undefined) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return 1
  const page = Number(value)
  return Number.isSafeInteger(page) && page >= 1 && page <= 10_000 ? page : 1
}

export default async function DailyPage({ searchParams }: DailyPageProps) {
  const query = await searchParams
  const requestedCategory = query.category
  const categorySlug = typeof requestedCategory === 'string' ? requestedCategory : undefined
  const page = parsePage(query.page)
  const { activeCategory, articles, categories, featuredArticle, hasError, hasNextPage } = await getDailyLandingData(categorySlug, page)

  return (
    <main className="daily-page editorial-library experience-module-library" data-module="daily">
      <header className="daily-hero library-intro"><div className="library-intro-copy">
        <p className="section-kicker">Intelligence / Every day</p>
        <h1>Evo Daily</h1>
        <p>Clear thinking for the work of becoming more. Practical perspectives on performance, relationships, wealth and life strategy.</p></div><div className="library-intro-art" aria-hidden="true"><ModuleArt module="daily"/><span>READ · REFLECT · APPLY</span></div>
      </header>

      <CategoryNavigation categories={categories} activeSlug={activeCategory?.slug} />

      {!hasError && featuredArticle && <FeaturedArticle article={featuredArticle} />}

      <section className="daily-latest" aria-labelledby="latest-heading">
        <div className="daily-section-heading">
          <div>
            <p className="section-index">The journal</p>
            <h2 id="latest-heading">{activeCategory ? activeCategory.name : 'Latest intelligence'}</h2>
          </div>
          {(articles.length > 0 || page > 1) && <p>Page {page} / {articles.length} {articles.length === 1 ? 'article' : 'articles'}</p>}
        </div>

        {hasError ? (
          <div className="daily-notice" role="status">
            <p>THE JOURNAL IS TEMPORARILY UNAVAILABLE</p>
            <h2>We&apos;re restoring the signal.</h2>
            <span>Please return shortly to continue reading Evo Daily.</span>
          </div>
        ) : articles.length === 0 ? (
          <DailyEmptyState categorySlug={activeCategory?.slug} filtered={Boolean(activeCategory)} page={page} featuredOnly={Boolean(featuredArticle)} />
        ) : (
          <div className={`article-grid library-adaptive-grid count-${Math.min(articles.length, 3)}`}>
            {articles.map((article) => <ArticleCard article={article} key={article.id} />)}
          </div>
        )}
        {!hasError && <DailyPagination categorySlug={activeCategory?.slug} hasNextPage={hasNextPage} page={page} />}
      </section>
      <EcosystemDiscovery current="daily"/>
    </main>
  )
}
