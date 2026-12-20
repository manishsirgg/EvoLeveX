import {EcosystemDiscovery} from '@/components/site/ecosystem-discovery'
import { VaultBookActions } from '@/components/vault/vault-book-actions'
import { ProductReviews } from '@/components/site/product-reviews'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { vaultPurchasesEnabled } from '@/lib/launch-commerce'
import { VaultBuyNow } from '@/components/vault/vault-buy-now'
import { VaultProductCarousel, type CarouselImage } from '@/components/vault/vault-product-carousel'
import { formatMoney } from '@/lib/currency'
import { getCurrencyPreference } from '@/lib/currency-preference'
import { resolveStorefrontPrice } from '@/lib/fx/storefront-price'
import { getPublicVaultBook, vaultProductModeLabel, vaultProductUrl } from '@/lib/vault'
import { createClient } from '@/lib/supabase/server'
import { userOwnsVaultProduct } from '@/lib/vault-access'

type VaultBookPageProps = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: VaultBookPageProps): Promise<Metadata> {
  const product = await getPublicVaultBook((await params).slug)
  if (!product) return {}

  const title = product.seoTitle?.trim() || product.name
  const description = product.seoDescription?.trim() || product.shortDescription?.trim() || undefined
  const canonical = vaultProductUrl(product.slug)
  const image = product.coverImageUrl?.trim()

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: 'website',
      title,
      description,
      url: canonical,
      images: image ? [{ url: image, alt: product.name }] : undefined,
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title,
      description,
      images: image ? [image] : undefined,
    },
  }
}

function Detail({ label, value }: { label: string; value: string | number }) {
  return <div><dt>{label}</dt><dd>{value}</dd></div>
}

export default async function VaultBookPage({ params }: VaultBookPageProps) {
  const [product, selectedCurrency] = await Promise.all([
    getPublicVaultBook((await params).slug),
    getCurrencyPreference(),
  ])
  if (!product) notFound()

  const modeLabel = vaultProductModeLabel(product.productMode)
  const displayPrice = await resolveStorefrontPrice({
    baseAmount: product.price,
    baseCurrency: product.currency,
    selectedCurrency,
  })
  const price = formatMoney(displayPrice.amount, displayPrice.currency)
  const description = product.description?.trim()
  const preview = product.book.previewText?.trim()
  const galleryImages = product.images.filter((image) => image.publicUrl !== product.coverImageUrl)
  const carouselImages: CarouselImage[] = [
    ...(product.coverImageUrl ? [{
      id: `cover-${product.id}`,
      src: product.coverImageUrl,
      alt: `Cover of ${product.name}`,
    }] : []),
    ...galleryImages.map((image) => ({
      id: image.id,
      src: image.publicUrl,
      alt: image.altText?.trim() || `${product.name} detail`,
    })),
  ]
  const supabase = await createClient()
  const relatedResult = await supabase.from('evo_vault_products')
    .select('id,name,slug,short_description,price,currency,cover_image_url')
    .eq('is_active', true).eq('kind', 'book').neq('id', product.id)
    .eq('category_id', product.category?.slug ? (await supabase.from('evo_vault_categories').select('id').eq('slug', product.category.slug).maybeSingle()).data?.id ?? '' : '')
    .order('is_featured', { ascending: false }).order('created_at', { ascending: false }).limit(6)
  let relatedBooks = relatedResult.data ?? []
  if (!relatedBooks.length) {
    const fallback = await supabase.from('evo_vault_products')
      .select('id,name,slug,short_description,price,currency,cover_image_url')
      .eq('is_active', true).eq('kind', 'book').neq('id', product.id)
      .order('is_featured', { ascending: false }).order('created_at', { ascending: false }).limit(6)
    relatedBooks = fallback.data ?? []
  }
  const { data: { user } } = await supabase.auth.getUser()
  const { data: savedBook } = user ? await supabase.from('evo_vault_book_bookmarks').select('vault_product_id').eq('user_id', user.id).eq('vault_product_id', product.id).maybeSingle() : { data: null }
  let isOwned = false
  if (user && product.productMode === 'digital') {
    isOwned = await userOwnsVaultProduct(supabase, user.id, product.id)
  }

  return (
    <main className="vault-product-page commerce-detail experience-detail">
      <Link className="vault-product-back" href="/vault">← Back to Evo Vault</Link>

      <article className="vault-product-layout">
        <section className="vault-product-media" aria-label={`${product.name} imagery`}>
          <VaultProductCarousel images={carouselImages} productName={product.name} />
        </section>

        <section className="vault-product-panel" aria-labelledby="vault-product-title">
          <div className="vault-product-labels">
            <span>Evo Vault</span>
            {product.category && <span>{product.category.name}</span>}
          </div>
          <h1 id="vault-product-title">{product.name}</h1>
          {product.book.authorName && <p className="vault-product-author">By {product.book.authorName}</p>}
          <div className="mt-4"><VaultBookActions productId={product.id} productName={product.name} productPath={`/vault/${encodeURIComponent(product.slug)}`} authenticated={Boolean(user)} initiallySaved={Boolean(savedBook)} /></div>
          {product.shortDescription && <p className="vault-product-deck">{product.shortDescription}</p>}

          <dl className="vault-product-details">
            <Detail label="Format" value={modeLabel} />
            {product.book.pageCount && <Detail label="Length" value={`${product.book.pageCount} pages`} />}
            {product.book.isbn && <Detail label="ISBN" value={product.book.isbn} />}
          </dl>

          <div className="vault-purchase-card">
            <p className="vault-purchase-label">Price</p>
            <p className="vault-product-price">{price}</p>
            {product.productMode === 'digital' && (isOwned || vaultPurchasesEnabled()) ? (
              <VaultBuyNow productId={product.id} productName={product.name}
                returnPath={`/vault/${encodeURIComponent(product.slug)}`}
                isAuthenticated={Boolean(user)} isOwned={isOwned}
                displayAmount={displayPrice.amount} displayCurrency={displayPrice.currency} />
            ) : (
              <>
                <button className="button button-primary vault-buy-button" type="button" disabled>Unavailable</button>
                <p className="vault-purchase-status">New purchases are currently unavailable. Existing customers can access their resources in their account library.</p><Link className="commerce-library-link" href="/account">Go to your account <span aria-hidden="true">↗</span></Link>
              </>
            )}
          </div>
        </section>
      </article>

      {product.book.authorIntro?.trim() ? (
        <section className="vault-product-author-bio" aria-labelledby="vault-about-author">
          <div className="vault-product-author-heading">
            <p className="section-index">About the author</p>
            <h2 id="vault-about-author">{product.book.authorName || 'The author'}</h2>
          </div>
          <p>{product.book.authorIntro}</p>
        </section>
      ) : null}
      {(description || preview) && (
        <div className="vault-product-reading">
          {description && (
            <section className="vault-product-description" aria-labelledby="vault-about-heading">
              <p className="section-index">About the book</p>
              <h2 id="vault-about-heading">Built for deliberate evolution.</h2>
              <div>{description}</div>
            </section>
          )}
          {preview && (
            <aside className="vault-product-preview" aria-labelledby="vault-preview-heading">
              <p className="section-index">Preview</p>
              <h2 id="vault-preview-heading">Inside the book</h2>
              <blockquote>{preview}</blockquote>
            </aside>
          )}
        </div>
      )}
      {relatedBooks.length > 0 ? (
        <section className="mt-14 border-t border-white/10 pt-10" aria-labelledby="related-books-heading">
          <p className="section-index">Keep exploring</p>
          <h2 id="related-books-heading" className="mt-2 text-2xl font-semibold text-white">Related Books</h2>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {relatedBooks.map((book) => (
              <Link key={book.id} href={`/vault/${encodeURIComponent(book.slug)}`} className="group min-w-0">
                <div className="aspect-[3/4] overflow-hidden rounded-lg border border-white/10 bg-zinc-900">
                  {book.cover_image_url ? <img src={book.cover_image_url} alt={`Cover of ${book.name}`} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" /> : <div className="flex h-full items-center justify-center p-3 text-center text-sm text-zinc-400">{book.name}</div>}
                </div>
                <h3 className="mt-3 line-clamp-2 text-sm font-semibold text-white group-hover:text-amber-200">{book.name}</h3>
                <p className="mt-1 text-xs text-zinc-400">{formatMoney(Number(book.price), book.currency as typeof displayPrice.currency)}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      <ProductReviews productType="vault" productId={product.id} productSlug={product.slug} />
      <EcosystemDiscovery current="vault"/>
    </main>
  )
}
