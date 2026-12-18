'use client'
import { useEffect, useRef, useState, type DragEvent } from 'react'
import { DAILY_BLOCK_LABELS, DAILY_BLOCK_TYPES, type DailyBlockType } from '@/lib/daily-blocks'
import { splitEditorialParagraphs } from '@/lib/daily-paragraphs'
import { FaqFields } from './faq-fields'
import type { FaqItem } from '@/lib/daily-faq'

export type StagedBlock = {
  id: string; block_type: DailyBlockType; position_after_paragraph: number; sort_order: number
  heading: string; body: string; image_url: string; image_alt: string; caption: string
  external_url: string; button_label: string; affiliate_disclosure: string
  evo_tv_video_id: string; vault_product_id: string; store_product_id: string
  variant: 'standard'|'wide'; is_active: boolean; faq_mode?: boolean; faq_items?: FaqItem[]
}
type Props = { content: string; disabled: boolean; videos: {id:string;title:string}[]; vaultProducts:{id:string;name:string}[]; storeProducts:{id:string;name:string}[]; onPreviewBlocks?: (blocks: StagedBlock[]) => void; onImagePreview?: (images: Record<string,string>) => void }
type Dragged = { kind: 'new'; type: DailyBlockType; faq?: boolean } | { kind: 'move'; id: string }
const templates: { type: DailyBlockType; description: string; glyph: string; faq?: boolean }[] = [
  {type:'section_heading',description:'Section break',glyph:'H2'},
  {type:'pull_quote',description:'Highlighted quote',glyph:'❝'},
  {type:'image',description:'Editorial photo',glyph:'▧'},
  {type:'callout',description:'Key takeaway',glyph:'✦'},
  {type:'callout',description:'Expandable Q&A',glyph:'FAQ',faq:true},
  {type:'divider',description:'Visual separator',glyph:'—'},
  {type:'evo_tv',description:'Related video',glyph:'▶'},
  {type:'evo_vault',description:'Vault content',glyph:'◇'},
  {type:'evo_store',description:'Store product',glyph:'▣'},
  {type:'affiliate',description:'Recommendation',glyph:'↗'},
  {type:'cta',description:'Reader CTA',glyph:'➜'},
]
const fieldClass = 'w-full rounded-lg border border-white/15 bg-[#090b0e] px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-amber-300 focus:outline-none'
function emptyBlock(type:DailyBlockType, position:number, faq=false):StagedBlock {
  return {id:crypto.randomUUID(),block_type:type,position_after_paragraph:position,sort_order:0,
    heading:'',body:'',image_url:'',image_alt:'',caption:'',external_url:'',button_label:'',affiliate_disclosure:'',
    evo_tv_video_id:'',vault_product_id:'',store_product_id:'',variant:'standard',is_active:true,faq_mode:faq,faq_items:faq?[{question:'',answer:''}]:[]}
}

export function DraftMagazineCanvas({content,disabled,videos,vaultProducts,storeProducts,onPreviewBlocks,onImagePreview}:Props) {
  const [blocks,setBlocks]=useState<StagedBlock[]>([])
  const [selected,setSelected]=useState<string|null>(null)
  const [drag,setDrag]=useState<Dragged|null>(null)
  const [target,setTarget]=useState<number|null>(null)
  const [notice,setNotice]=useState('')
  const [imagePreviews,setImagePreviews]=useState<Record<string,string>>({})
  const editorRef=useRef<HTMLDivElement>(null)
  const paragraphs=splitEditorialParagraphs(content)
  function add(type:DailyBlockType,position=paragraphs.length,faq=false) {
    if (blocks.length>=30) {setNotice('Maximum 30 magazine elements per new article.');return}
    const item=emptyBlock(type,position,faq)
    setBlocks(current=>[...current,item])
    setSelected(item.id); setNotice('')
    requestAnimationFrame(()=>editorRef.current?.scrollIntoView({behavior:'smooth',block:'nearest'}))
  }
  function patch(id:string,changes:Partial<StagedBlock>) {
    setBlocks(current=>current.map(item=>item.id===id?{...item,...changes}:item))
  }
  function remove(id:string) {setBlocks(current=>current.filter(item=>item.id!==id));if(selected===id)setSelected(null);setImagePreviews(v=>{const next={...v};delete next[id];return next})}
  function place(id:string,position:number) {
    setBlocks(current=>current.map(item=>item.id===id?{...item,position_after_paragraph:position}:item))
  }
  function drop(e:DragEvent<HTMLDivElement>,position:number) {
    e.preventDefault()
    const current=drag
    setDrag(null);setTarget(null)
    if (!current) return
    if (current.kind==='new') add(current.type,position,current.faq)
    else place(current.id,position)
  }
  const active=blocks.find(item=>item.id===selected)
  const ordered=blocks.map((block,index)=>({...block,position_after_paragraph:Math.min(paragraphs.length,block.position_after_paragraph),sort_order:index}))
  useEffect(()=>{onPreviewBlocks?.(ordered)},[blocks,paragraphs.length,onPreviewBlocks])
  useEffect(()=>{onImagePreview?.(imagePreviews)},[imagePreviews,onImagePreview])
  function input(label:string,value:string,onChange:(v:string)=>void,placeholder='') {
    return <label className="block text-xs font-semibold text-zinc-300">{label}<input className={fieldClass+' mt-2'} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/></label>
  }
  function textarea(label:string,value:string,onChange:(v:string)=>void) {
    return <label className="block text-xs font-semibold text-zinc-300">{label}<textarea rows={3} className={fieldClass+' mt-2'} value={value} onChange={e=>onChange(e.target.value)} /></label>
  }
  return <section id="magazine-step" aria-labelledby="magazine-studio-title" className="mt-5 rounded-2xl border border-amber-300/25 bg-[#0b0d10] p-4 sm:p-5">
    <input type="hidden" name="staged_magazine_blocks" value={JSON.stringify(ordered)} readOnly/>

    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs font-bold uppercase tracking-widest text-amber-300">Evo Daily · Live magazine studio</p>
        <h3 id="magazine-studio-title" className="mt-2 text-xl font-semibold text-white">Design your article before saving</h3>
        <p className="mt-2 text-xs leading-6 text-zinc-400">Drag a block from the library into any paragraph gap, or click to insert it at the end. Edit each block here. Everything saves with your article.</p></div>
      <span className="rounded-lg border border-white/15 px-3 py-2 text-xs text-amber-200">{blocks.length} blocks · {paragraphs.length} paragraphs</span>
    </div>
    {notice && <p role="alert" className="mt-3 rounded-lg border border-rose-400/30 p-3 text-xs text-rose-200">{notice}</p>}
    <div className="mt-5 grid gap-4 xl:grid-cols-[12rem_minmax(0,1fr)]">
      <aside className="rounded-xl border border-white/10 bg-black/30 p-3">
        <p className="mb-3 text-xs font-bold uppercase tracking-widest text-amber-200">Block library</p>
        <div className="grid grid-cols-2 gap-2 xl:grid-cols-1">
          {templates.map(template=><button key={template.type+(template.faq?'-faq':'')} draggable={!disabled}
            onDragStart={e=>{e.dataTransfer.effectAllowed='copy';setDrag({kind:'new',type:template.type,faq:template.faq})}}
            onDragEnd={()=>{setDrag(null);setTarget(null)}} type="button" disabled={disabled}
            onClick={()=>add(template.type,paragraphs.length,template.faq)}
            className="cursor-grab rounded-lg border border-white/10 bg-zinc-900/70 px-3 py-2.5 text-left hover:border-amber-300/70 disabled:opacity-50">
            <span className="mr-2 text-sm font-bold text-amber-300">{template.glyph}</span>
            <span className="text-xs font-semibold text-zinc-200">{template.faq?'FAQ':DAILY_BLOCK_LABELS[template.type]}</span>
            <span className="mt-1 block text-[10px] text-zinc-500">{template.description}</span>
          </button>)}
        </div>
      </aside>
      <div className="min-w-0 space-y-3">
        <div className="max-h-[38rem] overflow-y-auto rounded-xl border border-white/10 bg-[#101216] p-3 sm:p-4">
          {!paragraphs.length && <p className="mb-3 text-xs text-amber-200">Paste or write article text above to create paragraph positions. You can still add blocks before the article begins.</p>}
          {Array.from({length:paragraphs.length+1},(_,position)=><div key={position}>
            <div className={'min-h-10 rounded-lg border border-dashed px-3 py-2 '+(target===position?'border-amber-300 bg-amber-300/15':'border-white/15 bg-black/25')}
              onDragOver={e=>{if(drag){e.preventDefault();e.dataTransfer.dropEffect=drag.kind==='new'?'copy':'move';setTarget(position)}}}
              onDragLeave={()=>setTarget(v=>v===position?null:v)} onDrop={e=>drop(e,position)}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{position===0?'Before article begins':'After paragraph '+position} · Drop here</span>
                <button type="button" onClick={()=>add('image',position)} className="text-xs font-semibold text-amber-300 hover:text-white">+ Insert</button>
              </div>
              {ordered.filter(item=>item.position_after_paragraph===position).map(item=><div key={item.id}
                draggable={!disabled} onDragStart={e=>{e.dataTransfer.effectAllowed='move';setDrag({kind:'move',id:item.id})}}
                onDragEnd={()=>{setDrag(null);setTarget(null)}}
                className={'mt-2 flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 '+(selected===item.id?'border-amber-300/80 bg-amber-300/10':'border-white/15 bg-zinc-900')}>
                <span className="cursor-grab text-amber-300" title="Drag to rearrange">⠿</span>
                <button type="button" onClick={()=>setSelected(item.id)} className="min-w-0 flex-1 text-left text-xs font-semibold text-zinc-100">
                  <span className="block text-[10px] font-bold uppercase tracking-widest text-amber-300">{item.faq_mode?'FAQ':DAILY_BLOCK_LABELS[item.block_type]}</span>
                  {item.heading && <span className="mt-1 block truncate text-sm font-semibold">{item.heading}</span>}
                  {item.faq_mode && <span className="mt-1 block text-xs font-normal text-zinc-300">{item.faq_items?.length ?? 0} questions · {item.faq_items?.[0]?.question || 'Add your first question'}</span>}
                  {item.body && <span className="mt-1 block max-h-12 overflow-hidden text-xs font-normal leading-5 text-zinc-300">{item.body.slice(0,190)}</span>}
                  {item.block_type==='image' && item.image_url && /^https?:\/\//i.test(item.image_url) &&
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.image_url} alt={item.image_alt || 'Magazine preview'} className="mt-2 max-h-32 max-w-full rounded object-contain" />}
                  {item.button_label && <span className="mt-2 inline-block rounded bg-amber-300 px-3 py-1 text-xs font-semibold text-black">{item.button_label}</span>}
                </button>
                <button type="button" onClick={()=>setSelected(item.id)} className="text-xs text-amber-300">Edit</button>
                <button type="button" onClick={()=>remove(item.id)} aria-label={'Remove '+(item.faq_mode?'FAQ':DAILY_BLOCK_LABELS[item.block_type])} className="text-xs text-rose-300">✕</button>
              </div>)}
            </div>
            {position<paragraphs.length && <p className="border-l-2 border-zinc-700 py-3 pl-3 text-xs leading-5 text-zinc-400">{paragraphs[position].replace(/\s+/g,' ').slice(0,210)}{paragraphs[position].length>210?'…':''}</p>}
          </div>)}
        </div>
        <div ref={editorRef} className="rounded-xl border border-white/15 bg-zinc-950/70 p-4">
    {blocks.filter(block=>block.block_type==='image' || block.block_type==='affiliate').map(block=><label key={block.id}
      className={active?.id===block.id ? 'mt-4 block text-xs font-semibold text-zinc-300' : 'hidden'}>
      Upload image for {block.image_alt || 'magazine block'} (JPG, PNG, WebP · max 5 MB)
      <input type="file" accept="image/jpeg,image/png,image/webp" name={'staged_image_'+block.id}
        onChange={event=>{const file=event.target.files?.[0];if(file){setImagePreviews(prev=>({...prev,[block.id]:URL.createObjectURL(file)}))}else{setImagePreviews(prev=>{const next={...prev};delete next[block.id];return next})}}}
        className={fieldClass+' mt-2 file:mr-3 file:border-0 file:bg-amber-300 file:px-2 file:py-1 file:text-black'} />
    </label>)}
          {active ? <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div><p className="text-[10px] font-bold uppercase tracking-widest text-amber-300">Block settings</p><h4 className="mt-1 font-semibold text-white">{active.faq_mode?'FAQ':DAILY_BLOCK_LABELS[active.block_type]}</h4></div>
              <button type="button" onClick={()=>setSelected(null)} className="text-xs text-zinc-400 hover:text-white">Close</button>
            </div>
            <label className="block text-xs text-zinc-300">Placement
              <select value={Math.min(paragraphs.length,active.position_after_paragraph)} onChange={e=>patch(active.id,{position_after_paragraph:Number(e.target.value)})} className={fieldClass+' mt-2'}>
                {Array.from({length:paragraphs.length+1},(_,i)=><option value={i} key={i}>{i===0?'Before first paragraph':'After paragraph '+i}</option>)}
              </select>
            </label>
            {active.faq_mode && <FaqFields value={active.faq_items??[]} onChange={items=>patch(active.id,{faq_items:items})} />}
            {!active.faq_mode && ['section_heading','callout','cta','affiliate','pull_quote'].includes(active.block_type) && input(active.block_type==='pull_quote'?'Attribution':'Heading',active.heading,value=>patch(active.id,{heading:value}))}
            {!active.faq_mode && ['section_heading','callout','cta','affiliate','pull_quote'].includes(active.block_type) && textarea(active.block_type==='pull_quote'?'Quote':'Body',active.body,value=>patch(active.id,{body:value}))}
            {active.block_type==='image' && <>
              <p className="text-xs text-amber-200">The image upload field stays mounted in the magazine studio, preserving the selected file when you switch between blocks.</p>
              {input('Or use an image URL',active.image_url,value=>patch(active.id,{image_url:value}),'https://…')}
              {input('Image alt text',active.image_alt,value=>patch(active.id,{image_alt:value}),'Describe the image')}
              {input('Caption',active.caption,value=>patch(active.id,{caption:value}))}
              <label className="block text-xs text-zinc-300">Image width<select className={fieldClass+' mt-2'} value={active.variant} onChange={e=>patch(active.id,{variant:e.target.value as 'wide'|'standard'})}><option value="standard">Standard</option><option value="wide">Wide</option></select></label>
            </>}
            {active.block_type==='affiliate' && <>{input('Or use an affiliate image URL',active.image_url,v=>patch(active.id,{image_url:v}))}{input('Affiliate image alt text',active.image_alt,v=>patch(active.id,{image_alt:v}))}{input('Affiliate disclosure',active.affiliate_disclosure,v=>patch(active.id,{affiliate_disclosure:v}))}</>}
            {(['cta','affiliate'] as DailyBlockType[]).includes(active.block_type) && <>
              {input('Button URL',active.external_url,v=>patch(active.id,{external_url:v}),active.block_type==='cta'?'/circle or https://…':'https://…')}
              {input('Button label',active.button_label,v=>patch(active.id,{button_label:v}),'Explore now')}
            </>}
            {(['evo_tv','evo_vault','evo_store'] as DailyBlockType[]).includes(active.block_type) && <label className="block text-xs font-semibold text-zinc-300">Select active EvoLeveX content
              <select className={fieldClass+' mt-2'} value={active.block_type==='evo_tv'?active.evo_tv_video_id:active.block_type==='evo_vault'?active.vault_product_id:active.store_product_id}
                onChange={e=>patch(active.id,active.block_type==='evo_tv'?{evo_tv_video_id:e.target.value}:active.block_type==='evo_vault'?{vault_product_id:e.target.value}:{store_product_id:e.target.value})}>
                <option value="">Choose content</option>
                {(active.block_type==='evo_tv'?videos:active.block_type==='evo_vault'?vaultProducts:storeProducts).map(item=><option key={item.id} value={item.id}>{'title' in item?item.title:item.name}</option>)}
              </select>
            </label>}
            <label className="flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={active.is_active} onChange={e=>patch(active.id,{is_active:e.target.checked})} className="accent-amber-300"/>Active block</label>
            <p className="text-xs text-zinc-500">Changes are kept in your article draft until you press Save Draft, Schedule or Publish.</p>
          </div> : <div className="py-8 text-center text-sm text-zinc-500">Select a magazine block to edit its content and placement.</div>}
        </div>
      </div>
    </div>
    <p className="mt-4 text-xs leading-5 text-zinc-400">All blocks are part of this article submission. Save Draft, Schedule or Publish applies the complete layout. Existing articles use the same underlying magazine block storage.</p>
  </section>
}
