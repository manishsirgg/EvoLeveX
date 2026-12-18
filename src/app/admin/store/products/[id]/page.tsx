import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/admin-auth'
import { createClient } from '@/lib/supabase/server'
import { getStoreReadinessMessage } from '@/lib/admin-store-errors'
import { getStoreAdminProduct, getStoreAdminProductCategories, getStoreAdminProductImages, getStoreAdminProductVariants, inspectStoreAdminProductReadiness } from '@/lib/admin-store'
import { isStoreUuid } from '@/lib/admin-store-validation'
import { ProductVariantInventoryManager } from '../product-variant-inventory-manager'
import { StoreProductForm, StoreProductLifecycle } from '../product-form'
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
 if (code.includes('INVENTORY') || code.includes('WEIGHT')) return '#store-product-inventory'
 if (code.includes('VARIANT') || code.includes('PRICE')) return '#store-product-variants'
 return '#store-product-core'
}

export default async function StoreProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ success?: string; review?: string }> }) {
  await requireAdmin()
  const { id } = await params
  if (!isStoreUuid(id)) notFound()
  const [{ success, review }, productResult, categoryResult, readiness, imageResult, variantResult] = await Promise.all([searchParams, getStoreAdminProduct(id), getStoreAdminProductCategories(), inspectStoreAdminProductReadiness(id), getStoreAdminProductImages(id), getStoreAdminProductVariants(id)])
  if (!productResult.product && !productResult.hasError) notFound()
  if (!productResult.product) return <p role="alert" className="text-rose-200">This product could not be loaded right now.</p>
  const product = productResult.product
  const mappingDb = await createClient()
  const {data:printfulManaged,error:printfulMappingError} = await mappingDb.rpc('is_evo_store_printful_mapped_product',{p_product_id:product.id})
  // A deterministic counter changes the URL on each click without calling an impure clock function during render.
  const reviewNumber = Number(review)
  const nextReview = Number.isSafeInteger(reviewNumber) && reviewNumber >= 0 && reviewNumber < 1_000_000 ? reviewNumber + 1 : 1
  const reviewHref = `/admin/store/products/${id}?review=${nextReview}#store-product-readiness`
  const requirements = [['PHYSICAL_REQUIRED','Physical product'],['ACTIVE_CATEGORY_REQUIRED','Active category'],['IMAGE_REQUIRED','Active image'],['PRIMARY_IMAGE_REQUIRED','Exactly one active primary image'],['ACTIVE_VARIANT_REQUIRED','Active variant'],['VARIANT_WEIGHT_REQUIRED','Packed weights'],['VARIANT_INVENTORY_REQUIRED','Inventory records'],['VARIANT_PRICE_REQUIRED','Active positive prices']]
  const archived = product.publication_status === 'archived'
  const providerManaged = printfulMappingError ? true : printfulManaged !== false
  const steps = [{id:'core',label:'Product details'},{id:'images',label:'Images'},{id:'variants',label:'Variants & pricing'},{id:'inventory',label:'Inventory & shipping'},{id:'readiness',label:'Review & publish'}]
  const activeVariants = variantResult.variants.filter(v => v.is_active)
  const summary = [{label:'Category',value:categoryResult.hasError ? 'Unavailable' : categoryResult.categories.find(c=>c.id===product.category_id)?.name ?? 'Unassigned'},{label:'Active images',value:imageResult.hasError ? 'Unavailable' : String(imageResult.images.filter(i=>i.is_active).length)},{label:'Active variants',value:variantResult.hasError ? 'Unavailable' : `${activeVariants.length} / ${variantResult.variants.length}`},{label:'Active variants with price',value:variantResult.hasError ? 'Unavailable' : `${activeVariants.filter(v=>v.active_positive_price_count>0).length} / ${activeVariants.length}`},{label:'Stock records',value:variantResult.hasError ? 'Unavailable' : `${variantResult.variants.filter(v=>v.inventory_configured).length} / ${variantResult.variants.length}`}]
  return <section className="min-w-0 space-y-5"><div className="flex flex-wrap items-end justify-between gap-5 rounded-xl border border-white/10 border-t-amber-300 bg-gradient-to-br from-[#191d25] to-[#101217] p-6 sm:p-8"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">Evo Store · Products</p><h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{product.publication_status === 'archived' ? 'View' : 'Edit'} product</h1><p className="mt-3 text-zinc-400">{product.name} · <span className="capitalize">{product.publication_status}</span></p></div><Link href="/admin/store/products" className="button-secondary px-4 py-3 text-sm font-bold">Back to products</Link></div>
    {success ? <p role="status" className="mt-6 rounded-lg border border-emerald-400/30 bg-emerald-400/5 p-4 text-emerald-200">{success === 'created' ? 'Draft created successfully.' : success === 'published' ? 'Product published successfully.' : success === 'archived' ? 'Product archived successfully.' : 'Product changes saved successfully.'}</p> : null}
    <div className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_280px]">
      <aside className="order-first min-w-0 self-start rounded-xl border border-white/10 bg-[#161920] p-4 2xl:order-last 2xl:sticky 2xl:top-4">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-300">Product overview</p>
        <p className="mt-2 text-lg font-semibold capitalize">{product.publication_status}</p>
        <dl className="mt-4 grid grid-cols-2 gap-3 2xl:grid-cols-1">{summary.map(item=><div key={item.label} className="rounded-lg bg-black/20 p-3"><dt className="text-xs text-zinc-400">{item.label}</dt><dd className="mt-1 break-words font-semibold">{item.value}</dd></div>)}</dl>
        <p role={readiness.hasError ? 'alert' : undefined} className={readiness.hasError || readiness.issues.length ? 'mt-4 text-sm text-amber-200' : 'mt-4 text-sm text-emerald-300'}>{readiness.hasError ? 'Readiness check unavailable. Refresh before publishing.' : readiness.issues.length ? `${readiness.issues.length} readiness issues reported` : 'No readiness issues reported'}</p>
        <a href={reviewHref} className="mt-4 block rounded-lg border border-amber-300/40 p-3 text-center text-sm font-bold text-amber-300">Recheck publication readiness</a>
      </aside>
      <div className="min-w-0 space-y-6">
        <nav aria-label="Product setup steps" className="sticky top-0 z-20 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#161920] p-3 shadow-lg sm:grid-cols-3 xl:grid-cols-5">{steps.map((step,index)=><a key={step.id} href={`#store-product-${step.id}`} className="min-w-0 rounded-lg border border-white/10 p-3 text-sm font-semibold hover:border-amber-300/60"><span className="mb-1 block text-xs text-amber-300">0{index+1}</span>{step.label}</a>)}</nav>
        <div id="store-product-core" className="scroll-mt-48"><StoreProductForm product={product} categories={categoryResult.categories} separateLifecycle /></div>
        <div id="store-product-images" className="scroll-mt-48"><ProductImageManager productId={product.id} images={imageResult.images} hasError={imageResult.hasError} archived={archived} /></div>
        <div id="store-product-variants" className="scroll-mt-48"><ProductVariantManager productId={product.id} variants={variantResult.variants} hasError={variantResult.hasError} archived={archived} providerManaged={providerManaged} /></div>
        <section id="store-product-inventory" className="scroll-mt-48 rounded-xl border border-white/10 bg-[#161920] p-5"><h2 className="text-xl font-semibold">Inventory &amp; shipping</h2><p className="mt-2 text-sm text-zinc-400">Manage stock per variant. Packed shipping weights are edited in Variants &amp; pricing.</p>{printfulMappingError ? <p role="alert" className="mt-3 text-amber-200">Fulfilment mapping could not be verified. Local stock changes are disabled.</p> : null}{variantResult.hasError ? <p role="alert" className="mt-3 text-rose-200">Stock data could not be loaded.</p> : variantResult.variants.length ? variantResult.variants.map(v=><article key={v.id} className="mt-4 min-w-0 rounded-xl border border-white/10 bg-[#101217] p-4"><h3 className="break-words font-semibold">{v.sku}</h3><p className="mt-1 text-sm text-zinc-400">{v.weight_g ? `${v.weight_g} g packed weight` : 'Packed weight missing'}</p><ProductVariantInventoryManager productId={product.id} variantId={v.id} inventory={v.inventory} archived={archived} providerManaged={providerManaged} /></article>) : <p className="mt-4 text-zinc-400">Add a variant before configuring inventory.</p>}</section>
        <details className="rounded-xl border border-white/10 bg-[#161920] p-5"><summary className="cursor-pointer font-semibold">Advanced tools &amp; provider fulfilment</summary><div className="mt-4">
    {product.publication_status === 'draft' && !variantResult.hasError ? <BulkDraftPriceManager productId={product.id} variants={variantResult.variants} /> : null}
    {product.publication_status === 'draft' && !variantResult.hasError ? <BulkDraftWeightManager productId={product.id} variants={variantResult.variants} /> : null}
    {product.id === '1dc06ef8-9a2e-419f-9bc3-d3ec06c476e0' ? <PrintfulVariantReconciliationControl /> : null}
    {product.id === '1dc06ef8-9a2e-419f-9bc3-d3ec06c476e0' ? <TshirtProductionPreflightControl /> : null}
    {product.id === '1dc06ef8-9a2e-419f-9bc3-d3ec06c476e0' && !variantResult.hasError ? <TshirtShippingQuoteControl variants={variantResult.variants.map(v=>({id:v.id,sku:v.sku}))} enabled={process.env.PRINTFUL_VARIANT_SHIPPING_QUOTES_ENABLED === 'true'} /> : null}
    <PrintfulReadinessSnapshot product={product} images={imageResult.images} variants={variantResult.variants} imagesError={imageResult.hasError} variantsError={variantResult.hasError} />
        </div></details>
    <section id="store-product-readiness" className="scroll-mt-48 rounded-xl border border-white/10 bg-[#161920] p-5"><h2 className="text-xl font-semibold">Review & publish</h2><p className="mt-2 text-sm text-zinc-400">Advisory snapshot only. The database transaction is the final publication authority.</p><a href={reviewHref} className="mt-4 inline-block rounded-lg border border-amber-300/40 px-4 py-2 text-sm font-bold text-amber-300">Run readiness check</a><p className="mt-2 text-xs text-zinc-400">Save changes first. Checks use saved records only.</p>{!readiness.hasError && !readiness.issues.some(i=>i.code === "EVO_STORE_READY_PRODUCT_NOT_FOUND") ? <ul className="mt-4 grid gap-2 sm:grid-cols-2">{requirements.map(([code,label])=>{const failed=readiness.issues.some(i=>i.code===`EVO_STORE_READY_${code}`);const skipped=code.startsWith("VARIANT_") && readiness.issues.some(i=>i.code==="EVO_STORE_READY_ACTIVE_VARIANT_REQUIRED");return <li key={code} className="flex justify-between gap-2 rounded-lg border border-white/10 p-3 text-sm"><span>{label}</span><span className={failed?"text-rose-200":skipped?"text-zinc-400":"text-emerald-300"}>{failed?"Needs attention":skipped?"Not checked":"Passed"}</span></li>})}</ul>:null}{readiness.hasError ? <p role="alert" className="mt-4 text-rose-200">Readiness check unavailable. Refresh before publishing.</p> : readiness.issues.length ? <ul className="mt-4 space-y-2">{readiness.issues.map((issue, index) => <li key={`${issue.code}-${issue.variant_id ?? index}`} className="border border-amber-300/20 p-3 text-sm text-amber-100">{getStoreReadinessMessage(issue.code)}{issue.scope === 'variant' ? ' (variant)' : ''} <a href={readinessAnchor(issue.code)} className="ml-2 inline-block font-semibold text-amber-300 underline underline-offset-4 hover:text-amber-200">Review section</a></li>)}</ul> : <p className="mt-4 text-sm text-emerald-300">No current readiness issues were reported.</p>}</section>
    <StoreProductLifecycle product={product} publicationBlocked={readiness.hasError || readiness.issues.length > 0} />
      </div>
    </div>
  </section>
}
