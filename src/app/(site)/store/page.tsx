import {ModuleArt} from '@/components/site/module-art'
import {EcosystemDiscovery} from '@/components/site/ecosystem-discovery'
import type { Metadata } from 'next'
import Link from 'next/link'
import { HomeIcon } from '@/components/site/home-icon'

import { StorefrontProductCard } from '@/components/store/storefront-product-card'
import { getCurrencyPreference } from '@/lib/currency-preference'
import { getPublicStoreCatalog } from '@/lib/storefront'

export const metadata: Metadata = {
  title: 'Evo Store — Physical Merchandise',
  description: 'Purposeful EvoLeveX merchandise and everyday essentials designed for deliberate living.',
  alternates: { canonical: 'https://www.evolevex.com/store' },
  openGraph: { title: 'Evo Store — Physical Merchandise', url: 'https://www.evolevex.com/store', type: 'website', images: [{ url: '/favicon.ico', alt: 'EvoLeveX' }] },
}

export default async function StorePage({ searchParams }: { searchParams: Promise<{ category?: string | string[] }> }) {
  const rawCategory = (await searchParams).category
  const selectedCategory = typeof rawCategory === 'string' && rawCategory.trim() ? rawCategory : undefined
  const currency = await getCurrencyPreference()
  const catalog = await getPublicStoreCatalog(currency, selectedCategory)
  const navigationCategories = catalog.categories.slice().sort((a, b) => {
    const aParent = catalog.categories.find((category) => category.id === a.parent_id)
    const bParent = catalog.categories.find((category) => category.id === b.parent_id)
    const aGroup = aParent ?? a
    const bGroup = bParent ?? b
    return aGroup.name.localeCompare(bGroup.name) || (a.parent_id === null ? -1 : b.parent_id === null ? 1 : 0) || a.name.localeCompare(b.name)
  })
  const featured = catalog.products.filter((product) => product.isFeatured)
  const collection = catalog.products.filter((product) => !product.isFeatured)
  const emptyMessage = selectedCategory
    ? 'No products are currently available in this category.'
    : 'The Store collection is being prepared.'

  return <main className="store-page commerce-library experience-module-library" data-module="store">
    <header className="store-hero commerce-intro"><div><p className="section-kicker">Objects / Intention</p><h1>Evo <em>Store</em></h1><p>Purposeful merchandise and EvoLeveX essentials for men who value standards in every detail.</p></div><div className="commerce-intro-art" aria-hidden="true"><ModuleArt module="store"/><span>MADE WITH INTENTION</span></div></header>
    {catalog.categories.length > 0 && <nav className="store-categories" aria-label="Store categories">
      <Link href="/store" aria-current={!selectedCategory ? 'page' : undefined}>All</Link>
      {navigationCategories.map((category) => <Link key={category.id} href={`/store?category=${encodeURIComponent(category.slug)}`} aria-current={selectedCategory === category.slug ? 'page' : undefined}>{category.parent_id ? `↳ ${category.name}` : category.name}</Link>)}
    </nav>}
    {catalog.hasError ? <section className="store-empty"><h2>The Store is temporarily unavailable.</h2><p>Please try again shortly.</p></section>
      : catalog.products.length === 0 ? <section className="store-empty"><div className="commerce-state-icon" aria-hidden="true"><HomeIcon name="store" /></div><div><p className="section-index">{selectedCategory ? "Category" : "Collection in development"}</p><h2>{emptyMessage}</h2><p>{selectedCategory ? "Explore other categories while this collection grows." : "Our merchandise catalogue is being prepared. In the meantime, explore books and practical resources in Evo Vault."}</p><Link className="button button-secondary" href={selectedCategory ? "/store" : "/vault"}>{selectedCategory ? "View all categories" : "Explore Evo Vault"} <span aria-hidden="true">↗</span></Link></div></section> : <>
        {featured.length > 0 && <section className="store-section" aria-labelledby="store-featured"><div className="store-section-heading"><p className="section-index">Featured</p><h2 id="store-featured">Selected essentials.</h2></div><div className={`store-grid commerce-adaptive-grid count-${Math.min(featured.length,3)}`}>{featured.map((product) => <StorefrontProductCard key={product.id} product={product} />)}</div></section>}
        {collection.length > 0 && <section className="store-section" aria-labelledby="store-collection"><div className="store-section-heading"><p className="section-index">The collection</p><h2 id="store-collection">Made with intention.</h2></div><div className={`store-grid commerce-adaptive-grid count-${Math.min(collection.length,3)}`}>{collection.map((product) => <StorefrontProductCard key={product.id} product={product} />)}</div></section>}
      </>}
    <EcosystemDiscovery current="store"/>
    </main>
}
