import Link from 'next/link'
import { DailyBlock, DailyBlockResources, safeHttpUrl } from '@/lib/daily-blocks'
import { formatMoney } from '@/lib/currency'
import { isFaqMetadata, readFaqItems } from '@/lib/daily-faq'

/* External editorial images are intentionally runtime-configurable and cannot use a fixed Next Image host allowlist. */
/* eslint-disable @next/next/no-img-element */

function Copy({ value }: { value: string | null }) { return value ? <p>{value}</p> : null }
export function MagazineBlock({ block, resources }: { block: DailyBlock; resources: DailyBlockResources }) {
  if (block.block_type === 'section_heading') {
    const heading = block.heading?.trim()
    return heading ? <section className="magazine-section-heading"><span aria-hidden="true" /><h2>{heading}</h2><Copy value={block.body} /></section> : null
  }
  if (block.block_type === 'pull_quote') return block.body ? <figure className="magazine-pull-quote"><blockquote>“{block.body}”</blockquote>{block.heading && <figcaption>— {block.heading}</figcaption>}</figure> : null
  if (block.block_type === 'divider') return <div className="magazine-divider" aria-hidden="true"><span>◆</span></div>
  if (block.block_type === 'image') {
    const url = safeHttpUrl(block.image_url); if (!url) return null
    const wide = block.metadata?.variant === 'wide'
    return <figure className={`magazine-image${wide ? ' magazine-image-wide' : ''}`}><img src={url} alt={block.image_alt || ''} />{block.caption && <figcaption>{block.caption}</figcaption>}</figure>
  }
  if (block.block_type === 'callout' && isFaqMetadata(block.metadata)) {
    const items=readFaqItems(block.metadata)
    if(!items.length)return null
    return <section className="my-10 rounded-2xl border border-amber-300/25 bg-zinc-950/70 p-5 shadow-lg shadow-black/20 sm:p-7" aria-labelledby={`faq-title-${block.id}`}>
      <p className="text-xs font-bold uppercase tracking-[.2em] text-amber-300">Evo Daily · Questions answered</p>
      <h2 id={`faq-title-${block.id}`} className="mt-2 mb-5 text-2xl font-bold text-white">Frequently Asked Questions</h2>
      <div className="divide-y divide-white/10">{items.map((item,index)=><details key={index} className="group py-4">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold leading-7 text-zinc-100 hover:text-amber-200">
          <span>{item.question}</span><span aria-hidden="true" className="shrink-0 text-xl text-amber-300 group-open:rotate-45">+</span>
        </summary>
        <p className="mt-3 whitespace-pre-line text-sm leading-7 text-zinc-300">{item.answer}</p>
      </details>)}</div>
    </section>
  }
  if (block.block_type === 'callout') return <aside className="magazine-callout"><p className="magazine-label">Editor&apos;s note</p>{block.heading && <h3>{block.heading}</h3>}<Copy value={block.body} /></aside>
  if (block.block_type === 'evo_tv') {
    const video = block.evo_tv_video_id ? resources.videos[block.evo_tv_video_id] : null
    if (!video?.youtube_video_id) return null
    return <section className="magazine-video"><div className="magazine-promo-copy"><p className="magazine-label">Watch on Evo TV</p><h3>{video.title}</h3></div><div className="magazine-video-frame"><iframe src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtube_video_id)}`} title={video.title} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /></div></section>
  }
  if (block.block_type === 'evo_vault' || block.block_type === 'evo_store') {
    const item = block.block_type === 'evo_vault' ? (block.vault_product_id ? resources.vaultProducts[block.vault_product_id] : null) : (block.store_product_id ? resources.storeProducts[block.store_product_id] : null)
    if (!item) return null
    const isVault = block.block_type === 'evo_vault'
    const isCourse = isVault && 'kind' in item && item.kind === 'course'
    const amount = isVault && 'price' in item ? item.price : !isVault && 'base_price' in item ? item.base_price : null
    const price = amount !== null && item.currency ? formatMoney(amount, item.currency) : null
    const href = isVault ? (isCourse ? '/vault' : `/vault/${encodeURIComponent(item.slug)}`) : `/store/${encodeURIComponent(item.slug)}`
    const action = isCourse ? 'Explore courses & enrol' : isVault ? 'View book & buy now' : 'View product & buy now'
    return <Link href={href} className="magazine-product" aria-label={`${item.name} — ${action}`}>
      {item.cover_image_url && safeHttpUrl(item.cover_image_url) ? <img src={item.cover_image_url} alt={item.name} /> : <div className="magazine-product-image-fallback" aria-hidden="true">EvoLeveX</div>}
      <span className="magazine-product-copy"><span className="magazine-label">From Evo {isVault ? 'Vault' : 'Store'}{isCourse ? ' · Course' : ''}</span><strong className="magazine-product-title">{item.name}</strong>{item.short_description && <span>{item.short_description}</span>}{price && <strong>{price}</strong>}<span className="magazine-product-action">{action} →</span></span>
    </Link>
  }
  if (block.block_type === 'affiliate') {
    const url = safeHttpUrl(block.external_url); if (!url) return null
    return <aside className="magazine-affiliate">{block.image_url && safeHttpUrl(block.image_url) ? <img src={block.image_url} alt={block.image_alt || ''} /> : null}<div><p className="magazine-label">Recommended</p>{block.heading && <h3>{block.heading}</h3>}<Copy value={block.body} /><a href={url} target="_blank" rel="noopener noreferrer sponsored" className="button-primary magazine-action">{block.button_label || 'View recommendation'} ↗</a>{block.affiliate_disclosure && <small>{block.affiliate_disclosure}</small>}</div></aside>
  }
  if (block.block_type === 'cta') {
    const url = block.external_url?.startsWith('/') ? block.external_url : safeHttpUrl(block.external_url); if (!url) return null
    const external = !url.startsWith('/')
    return <aside className="magazine-cta"><div>{block.heading && <h3>{block.heading}</h3>}<Copy value={block.body} /></div>{external ? <a className="button-primary magazine-action" href={url} target="_blank" rel="noopener noreferrer">{block.button_label || 'Learn more'} ↗</a> : <Link className="button-primary magazine-action" href={url}>{block.button_label || 'Learn more'} →</Link>}</aside>
  }
  return null
}
