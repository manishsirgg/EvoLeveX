'use client'
import {useState} from 'react'
import {EditorialParagraph} from '@/components/site/editorial-formatted-text'
import {splitEditorialParagraphs} from '@/lib/daily-paragraphs'
import type {StagedBlock} from './draft-magazine-canvas'
import type {DailyBlock} from '@/lib/daily-blocks'
import {isFaqMetadata,readFaqItems,type FaqItem} from '@/lib/daily-faq'

type Block = StagedBlock | DailyBlock
type Props={title:string;excerpt:string;content:string;image:string;blocks:Block[];localImages?:Record<string,string>;resources?:{videos:{id:string;title:string;youtube_video_id?:string|null;thumbnail_url?:string|null}[];vaultProducts:{id:string;name:string;cover_image_url?:string|null;short_description?:string|null}[];storeProducts:{id:string;name:string;cover_image_url?:string|null;short_description?:string|null}[]}}
function textOf(value:string|null|undefined){return value||''}
function MagazinePreviewBlock({block,localImage,resources}:{block:Block;localImage?:string;resources:Props['resources']}) {
 const type=block.block_type
 const heading=textOf(block.heading)
 const body=textOf(block.body)
 const url=localImage || textOf(block.image_url)
 const ref=type==='evo_tv'?resources?.videos.find(x=>x.id===block.evo_tv_video_id):
   type==='evo_vault'?resources?.vaultProducts.find(x=>x.id===block.vault_product_id):
   type==='evo_store'?resources?.storeProducts.find(x=>x.id===block.store_product_id):null
 if(type==='divider')return <hr className="my-8 border-amber-300/40"/>
 if(type==='section_heading')return <div className="my-8 border-l-4 border-amber-300 pl-5"><h2 className="text-2xl font-bold text-white">{heading}</h2>{body&&<p className="mt-2 text-zinc-300">{body}</p>}</div>
 if(type==='pull_quote')return <figure className="my-8 border-y border-amber-300/30 bg-amber-300/5 px-5 py-7"><blockquote className="text-xl italic leading-relaxed text-amber-100">“{body}”</blockquote>{heading&&<figcaption className="mt-3 text-sm text-zinc-400">— {heading}</figcaption>}</figure>
 if(type==='image')return <figure className="my-8">{url?<>
   {/* eslint-disable-next-line @next/next/no-img-element */}
   <img src={url} alt={textOf(block.image_alt)} className="mx-auto max-h-[30rem] w-full rounded-lg object-contain"/>
   </>:<div className="grid min-h-48 place-items-center rounded border border-dashed border-white/20 text-zinc-500">Choose an editorial image</div>}{block.caption&&<figcaption className="mt-2 text-center text-xs text-zinc-400">{block.caption}</figcaption>}</figure>
 if(type==='callout' && (('faq_mode' in block && block.faq_mode === true) || ('metadata' in block && isFaqMetadata(block.metadata)))) {
   const items:FaqItem[]='faq_items' in block && Array.isArray(block.faq_items) ? block.faq_items : 'metadata' in block ? readFaqItems(block.metadata) : []
   return <section className="my-8 rounded-xl border border-amber-300/25 bg-zinc-950 p-5">
     <p className="text-xs font-bold uppercase tracking-widest text-amber-300">Frequently Asked Questions</p>
     <div className="mt-3 divide-y divide-white/10">{items.filter(x=>x.question.trim()||x.answer.trim()).map((item,i)=><details key={i} className="py-3">
       <summary className="cursor-pointer text-sm font-semibold text-white">{item.question||'Untitled question'}</summary>
       <p className="mt-2 whitespace-pre-line text-sm leading-6 text-zinc-300">{item.answer||'Add an answer'}</p>
     </details>)}</div>
   </section>
 }
 if(type==='callout')return <aside className="my-8 rounded-xl border border-amber-300/30 bg-amber-300/10 p-6"><p className="text-xs font-bold uppercase tracking-widest text-amber-300">Key insight</p>{heading&&<h3 className="mt-3 text-xl font-bold">{heading}</h3>}{body&&<p className="mt-3 leading-7 text-zinc-200">{body}</p>}</aside>
 if(type==='cta')return <aside className="my-8 rounded-xl bg-amber-300/10 p-6 text-center"><h3 className="text-xl font-bold">{heading||'Take the next step'}</h3><p className="my-3 text-zinc-300">{body}</p><span className="inline-block rounded bg-amber-300 px-5 py-3 font-semibold text-black">{block.button_label||'Explore more'} →</span></aside>
 if(type==='affiliate')return <aside className="my-8 rounded-xl border border-white/15 p-5">{url && <img src={url} alt={textOf(block.image_alt) || heading || 'Affiliate recommendation'} className="mb-4 max-h-64 w-full rounded-lg object-contain" />}<span className="text-xs font-bold uppercase text-amber-300">Recommended</span><h3 className="mt-2 text-lg font-bold">{heading}</h3><p className="mt-2 text-zinc-300">{body}</p><span className="mt-4 inline-block rounded bg-amber-300 px-4 py-2 text-sm text-black">{block.button_label||'View recommendation'} ↗</span></aside>
 return <aside className="my-8 rounded-xl border border-white/15 bg-zinc-900 p-5">
  <span className="text-xs font-bold uppercase tracking-widest text-amber-300">{type==='evo_tv'?'Watch on Evo TV':type==='evo_vault'?'From Evo Vault':'From Evo Store'}</span>
  <h3 className="mt-2 text-xl font-bold">{ref ? ('title' in ref ? ref.title : ref.name) : 'Selected EvoLeveX content'}</h3>
  {ref && 'youtube_video_id' in ref && typeof ref.youtube_video_id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(ref.youtube_video_id) &&
    <div className="mt-4 aspect-video overflow-hidden rounded-lg"><iframe loading="lazy" title={ref.title} src={'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(ref.youtube_video_id)} className="h-full w-full" allowFullScreen /></div>}
  {ref && 'cover_image_url' in ref && ref.cover_image_url && /^https?:\/\//i.test(ref.cover_image_url) &&
    // eslint-disable-next-line @next/next/no-img-element
    <img src={ref.cover_image_url} alt="" className="mt-4 max-h-64 w-full rounded-lg object-contain" />}
  {ref && 'short_description' in ref && ref.short_description && <p className="mt-3 text-sm text-zinc-300">{ref.short_description}</p>}
  {!ref && <p className="mt-2 text-sm text-zinc-400">The selected content is not available in the preview library.</p>}
 </aside>
}
export function ArticleLivePreview({title,excerpt,content,image,blocks,localImages,resources}:Props) {
 const [visible,setVisible]=useState(false)
 const [mobile,setMobile]=useState(false)
 const paragraphs=splitEditorialParagraphs(content)
 const sorted=[...blocks].filter(x=>x.is_active).sort((a,b)=>a.position_after_paragraph-b.position_after_paragraph||a.sort_order-b.sort_order)
 const slot=(position:number)=>sorted.filter(x=>Math.max(0,Math.min(paragraphs.length,x.position_after_paragraph))===position)
 return <>
  <button id="article-live-preview" type="button" onClick={()=>setVisible(true)} className="button-secondary w-full rounded-lg px-4 py-3 text-sm font-bold">Preview full article without saving ↗</button>
  {visible&&<div className="fixed inset-0 z-[110] overflow-y-auto bg-[#070809]/95 p-3 backdrop-blur-sm sm:p-6" role="dialog" aria-modal="true" aria-label="Unsaved full article preview">
    <div className="mx-auto max-w-5xl">
      <div className="sticky top-0 z-10 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/30 bg-zinc-950/95 p-3">
        <div><strong className="text-sm text-white">Unsaved article preview</strong><p className="text-xs text-zinc-400">This is a local editorial preview, not a published page.</p></div>
        <div className="flex gap-2">
          <button type="button" onClick={()=>setMobile(v=>!v)} className="rounded border border-white/15 px-3 py-2 text-xs text-zinc-200">{mobile?'Desktop':'Mobile'} view</button>
          <button type="button" onClick={()=>setVisible(false)} className="rounded bg-amber-300 px-4 py-2 text-xs font-bold text-black">Close preview</button>
        </div>
      </div>
      <article className={'mx-auto min-h-screen rounded-2xl border border-white/10 bg-[#101215] px-5 py-8 text-zinc-100 shadow-2xl sm:px-10 sm:py-12 '+(mobile?'max-w-[390px]':'max-w-[860px]')}>
        <p className="text-xs font-bold uppercase tracking-[.2em] text-amber-300">Evo Daily · Evolve. Elevate. Excel.</p>
        <h1 className="mt-5 text-3xl font-extrabold leading-tight sm:text-5xl">{title||'Your article title'}</h1>
        {excerpt&&<p className="mt-5 text-lg leading-8 text-zinc-300">{excerpt}</p>}
        {image&&/* eslint-disable-next-line @next/next/no-img-element */<img src={image} alt={title+' featured image'} className="mt-7 aspect-video w-full rounded-xl object-cover"/>}
        <div className="mt-9">
          {slot(0).map(b=><MagazinePreviewBlock key={b.id} block={b} localImage={localImages?.[b.id]} resources={resources}/>)}
          {paragraphs.length?paragraphs.map((paragraph,i)=><div key={i}>
            <div className="article-paragraph editorial-prose-block text-base leading-8 text-zinc-200"><EditorialParagraph text={paragraph}/></div>
            {slot(i+1).map(b=><MagazinePreviewBlock key={b.id} block={b} localImage={localImages?.[b.id]} resources={resources}/>)}
          </div>):<p className="text-zinc-500">Article paragraphs appear here as you write.</p>}
        </div>
      </article>
      <p className="mx-auto mt-4 max-w-3xl text-center text-xs text-zinc-500">Review your complete article composition before saving. Video previews may load, but no purchasing, scheduling, or publishing actions run here.</p>
    </div>
  </div>}
 </>
}
