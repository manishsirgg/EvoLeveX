import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/admin-auth'
import { createClient } from '@/lib/supabase/server'
import { getStoreReadinessMessage } from '@/lib/admin-store-errors'
import { getStoreAdminProduct, getStoreAdminProductCategories, getStoreAdminProductImages, getStoreAdminProductVariants, inspectStoreAdminProductReadiness } from '@/lib/admin-store'
import { isStoreUuid } from '@/lib/admin-store-validation'
import { StoreProductForm } from '../product-form'
import { ProductImageManager } from '../product-image-manager'
import { ProductVariantManager } from '../product-variant-manager'
import { BulkDraftPriceManager } from '../bulk-draft-price-manager'
import { BulkDraftWeightManager } from '../bulk-draft-weight-manager'
import { PrintfulReadinessSnapshot } from '../printful-readiness-snapshot'
import { PrintfulVariantReconciliationControl } from '../printful-variant-reconciliation-control'
import { TshirtProductionPreflightControl } from '../tshirt-production-preflight-control'
import { TshirtShippingQuoteControl } from '../tshirt-shipping-quote-control'

function readinessAnchor(code: string): string {
 if (code.includes('CATEGORY') || code.includes('PHYSICAL')) return '#store-product-core'
 if (code.includes('IMAGE')) return '#store-product-images'
 if (code.includes('VARIANT') || code.includes('INVENTORY') || code.includes('PRICE')) return '#store-product-variants'
 return '#store-product-core'
}

export default async function StoreProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ success?: string }> }) {
  await requireAdmin()
  const { id } = await params
  if (!isStoreUuid(id)) notFound()
  const [{ success }, productResult, categoryResult, readiness, imageResult, variantResult] = await Promise.all([searchParams, getStoreAdminProduct(id), getStoreAdminProductCategories(), inspectStoreAdminProductReadiness(id), getStoreAdminProductImages(id), getStoreAdminProductVariants(id)])
  if (!productResult.product && !productResult.hasError) notFound()
  if (!productResult.product) return <p role="alert" className="text-rose-200">This product could not be loaded right now.</p>
  const product = productResult.product
  const mappingDb = await createClient()
  const {data:printfulManaged,error:printfulMappingError} = await mappingDb.rpc('is_evo_store_printful_mapped_product',{p_product_id:product.id})
  return <section><div className="flex flex-wrap items-end justify-between gap-5 rounded-xl border border-white/10 border-t-amber-300 bg-gradient-to-br from-[#191d25] to-[#101217] p-6 sm:p-8"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">Evo Store · Products</p><h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{product.publication_status === 'archived' ? 'View' : 'Edit'} product</h1><p className="mt-3 text-zinc-400">{product.name} · <span className="capitalize">{product.publication_status}</span></p></div><Link href="/admin/store/products" className="button-secondary px-4 py-3 text-sm font-bold">Back to products</Link></div>
    {success ? <p role="status" className="mt-6 rounded-lg border border-emerald-400/30 bg-emerald-400/5 p-4 text-emerald-200">{success === 'created' ? 'Draft created successfully.' : success === 'published' ? 'Product published successfully.' : success === 'archived' ? 'Product archived successfully.' : 'Product changes saved successfully.'}</p> : null}
    <nav aria-label="Product sections" className="mt-5 flex flex-wrap gap-2 rounded-xl border border-white/10 bg-[#161920] p-3">{[{id:"core",label:"Product details"},{id:"images",label:"Images"},{id:"variants",label:"Variants & inventory"},{id:"readiness",label:"Publication readiness"}].map(section => <a key={section.id} href={`#store-product-${section.id}`} className="rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold hover:border-amber-300/60">{section.label}</a>)}</nav><div id="store-product-core" className="scroll-mt-6"><StoreProductForm product={product} categories={categoryResult.categories} /></div>
    <div id="store-product-images" className="scroll-mt-6"><ProductImageManager productId={product.id} images={imageResult.images} hasError={imageResult.hasError} archived={product.publication_status === 'archived'} /></div>
    <div id="store-product-variants" className="scroll-mt-6"><ProductVariantManager productId={product.id} variants={variantResult.variants} hasError={variantResult.hasError} archived={product.publication_status === 'archived'} providerManaged={printfulMappingError ? true : printfulManaged !== false} /></div>
    {product.publication_status === 'draft' && !variantResult.hasError ? <BulkDraftPriceManager productId={product.id} variants={variantResult.variants} /> : null}
    {product.publication_status === 'draft' && !variantResult.hasError ? <BulkDraftWeightManager productId={product.id} variants={variantResult.variants} /> : null}
    {product.id === '1dc06ef8-9a2e-419f-9bc3-d3ec06c476e0' ? <PrintfulVariantReconciliationControl /> : null}
    {product.id === '1dc06ef8-9a2e-419f-9bc3-d3ec06c476e0' ? <TshirtProductionPreflightControl /> : null}
    {product.id === '1dc06ef8-9a2e-419f-9bc3-d3ec06c476e0' && !variantResult.hasError ? <TshirtShippingQuoteControl variants={variantResult.variants.map(v=>({id:v.id,sku:v.sku}))} enabled={process.env.PRINTFUL_VARIANT_SHIPPING_QUOTES_ENABLED === 'true'} /> : null}
    <PrintfulReadinessSnapshot product={product} images={imageResult.images} variants={variantResult.variants} imagesError={imageResult.hasError} variantsError={variantResult.hasError} />
    <section id="store-product-readiness" className="mt-8 scroll-mt-6 rounded-xl border border-white/10 bg-[#161920] p-5"><h2 className="text-xl font-semibold">Publication / Readiness</h2><p className="mt-2 text-sm text-zinc-400">Advisory snapshot only. The database transaction is the final publication authority.</p>{readiness.hasError ? <p role="alert" className="mt-4 text-rose-200">Readiness could not be inspected right now.</p> : readiness.issues.length ? <ul className="mt-4 space-y-2">{readiness.issues.map((issue, index) => <li key={`${issue.code}-${issue.variant_id ?? index}`} className="border border-amber-300/20 p-3 text-sm text-amber-100">{getStoreReadinessMessage(issue.code)}{issue.scope === 'variant' ? ' (variant)' : ''} <a href={readinessAnchor(issue.code)} className="ml-2 inline-block font-semibold text-amber-300 underline underline-offset-4 hover:text-amber-200">Review section</a></li>)}</ul> : <p className="mt-4 text-sm text-emerald-300">No current readiness issues were reported.</p>}</section>
  </section>
}
