'use client'

import { DragEvent, useState, useTransition } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'

import { BlockComposerData } from '@/lib/admin-daily-editor'
import { DailyBlock, DAILY_BLOCK_LABELS, DailyBlockType } from '@/lib/daily-blocks'
import { splitEditorialParagraphs } from '@/lib/daily-paragraphs'
import { moveBlockAction } from './block-actions'
import { BlockForm } from './magazine-block-composer'
import { isFaqMetadata } from '@/lib/daily-faq'

type Props = {
  articleId: string
  savedContent: string
  currentContent: string
  data: BlockComposerData
  blockError?: string
  blockSuccess?: string
}

const templates: { type: DailyBlockType; name: string; symbol: string; faq?:boolean }[] = [
  { type: 'section_heading', name: 'Heading', symbol: 'H2' },
  { type: 'pull_quote', name: 'Quote', symbol: '❝' },
  { type: 'image', name: 'Image', symbol: '▧' },
  { type: 'callout', name: 'Callout', symbol: '✦' },
  { type: 'callout', name: 'FAQ', symbol: '?', faq:true },
  { type: 'divider', name: 'Divider', symbol: '—' },
  { type: 'evo_tv', name: 'Evo TV', symbol: '▶' },
  { type: 'evo_vault', name: 'Evo Vault', symbol: '◇' },
  { type: 'evo_store', name: 'Evo Store', symbol: '▣' },
  { type: 'affiliate', name: 'Affiliate', symbol: '↗' },
  { type: 'cta', name: 'CTA', symbol: '➜' },
]

export function InlineMagazineBoard({ articleId, savedContent, currentContent, data, blockError, blockSuccess }: Props) {
  const router = useRouter()
  const [editing, setEditing] = useState<DailyBlock | null>(null)
  const [newType, setNewType] = useState<DailyBlockType | null>(null)
  const [newFaq,setNewFaq]=useState(false)
  const [newPosition, setNewPosition] = useState(0)
  const [dragging, setDragging] = useState<string | null>(null)
  const [highlight, setHighlight] = useState<number | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [mounted, setMounted] = useState(false)

  // The insertion locations are based on the saved paragraph anchors. If unsaved
  // text changes the count, require saving first so blocks never drift silently.
  const paragraphs = splitEditorialParagraphs(savedContent)
  const isDirty = currentContent !== savedContent
  const sorted = [...data.blocks].sort((a,b) => a.position_after_paragraph - b.position_after_paragraph || a.sort_order - b.sort_order)
  const byPosition = new Map<number, DailyBlock[]>()
  sorted.forEach(block => {
    const key = Math.min(Math.max(block.position_after_paragraph, 0), paragraphs.length)
    byPosition.set(key, [...(byPosition.get(key) || []), block])
  })

  function openNew(type: DailyBlockType, position = paragraphs.length, faq=false) {
    if (isDirty) { setMessage('Save your article changes before adding a magazine block. This keeps block positions aligned with the published paragraphs.'); return }
    setEditing(null)
    setNewPosition(position)
    setNewType(type)
    setNewFaq(faq)
    setMounted(true)
  }
  function openEdit(block: DailyBlock) {
    if (isDirty) { setMessage('Save the article text before editing magazine blocks to avoid losing unsaved changes.'); return }
    setNewType(null)
    setNewFaq(false)
    setEditing(block)
    setMounted(true)
  }
  function close() { setNewType(null); setEditing(null); setMounted(false) }
  function move(blockId: string, target: number) {
    if (isDirty || isPending) { setMessage('Please save the article body before rearranging blocks.'); return }
    setMessage(null)
    startTransition(async () => {
      try {
        const result = await moveBlockAction(articleId, blockId, target)
        if (result.error) setMessage(result.error)
        else { setMessage('Block position updated.'); router.refresh() }
      } catch { setMessage('The block could not be moved. Please retry.') }
    })
  }
  function dragStart(event: DragEvent<HTMLElement>, blockId: string) {
    if (isDirty) { event.preventDefault(); setMessage('Save article changes before dragging magazine blocks.'); return }
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', blockId)
    setDragging(blockId)
  }
  function drop(event: DragEvent<HTMLElement>, position: number) {
    event.preventDefault()
    const id = event.dataTransfer.getData('text/plain') || dragging
    setDragging(null); setHighlight(null)
    if (id && data.blocks.some(block => block.id === id)) move(id, position)
  }
  const editForm = (editing || newType) && (
    <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/85 px-3 py-8 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Magazine block editor">
      <div className="w-full max-w-3xl rounded-2xl border border-amber-300/30 bg-[#111316] p-4 shadow-2xl shadow-black sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <div><p className="text-xs font-bold uppercase tracking-widest text-amber-300">Evo Daily · Magazine element</p><h3 className="mt-2 text-xl font-semibold text-white">{editing ? 'Edit magazine block' : 'Add magazine block'}</h3></div>
          <button type="button" onClick={close} className="rounded-lg border border-white/15 px-3 py-2 text-sm text-zinc-300 hover:text-white">Close ✕</button>
        </div>
        <p className="mt-3 text-xs leading-5 text-zinc-400">This block is saved separately from the article body. The preview and public layout will use the same paragraph position.</p>
        <BlockForm key={editing?.id || String(newType) + newPosition} articleId={articleId} block={editing || undefined}
          data={data} content={savedContent} initialType={newType || undefined} initialPosition={editing ? undefined : newPosition} initialFaq={newFaq} onCancel={close} />
      </div>
    </div>
  )

  return <section id="inline-magazine-board" className="mt-6 rounded-xl border border-amber-300/20 bg-zinc-950/80 p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-amber-300">Magazine layout · Inside your article studio</p>
        <h3 className="mt-2 text-xl font-semibold text-white">Place blocks between paragraphs</h3>
        <p className="mt-2 max-w-2xl text-xs leading-6 text-zinc-400">Drag a block to a paragraph gap, or choose a position from its menu. Click any block to edit it without navigating to another screen.</p>
      </div>
      <span className="rounded-lg border border-white/10 px-3 py-2 text-xs text-amber-100">{data.blocks.length} blocks</span>
    </div>
    {isDirty && <p role="status" className="mt-4 rounded-lg border border-amber-300/40 bg-amber-300/10 p-3 text-sm text-amber-100">Unsaved article changes detected. Save Changes before adding or moving magazine blocks so placements stay accurate.</p>}
    {(message || blockError) && <p role="alert" className="mt-3 rounded-lg border border-rose-400/30 bg-rose-950/20 p-3 text-sm text-rose-200">{message || blockError}</p>}
    {blockSuccess && <p role="status" className="mt-3 text-sm text-emerald-300">Magazine block {blockSuccess} successfully.</p>}
    {data.hasError && <p role="alert" className="mt-3 text-sm text-amber-200">Some magazine resources could not load: {data.failedSources.join(', ')}.</p>}
    <div className="mt-5 flex flex-wrap gap-2">
      {templates.map(item => <button key={item.name} type="button" disabled={isDirty} onClick={()=>openNew(item.type,paragraphs.length,item.faq)} className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-amber-300/60 disabled:cursor-not-allowed disabled:opacity-40"><span className="mr-1.5 text-amber-300">{item.symbol}</span>{item.name}</button>)}
    </div>

    <div className="mt-5 max-h-[36rem] space-y-1 overflow-y-auto rounded-lg border border-white/10 bg-black/20 p-3">
      {Array.from({length: paragraphs.length + 1}, (_,position) => (
        <div key={position}>
          <div onDragOver={e=>{if(!isDirty){e.preventDefault();e.dataTransfer.dropEffect='move';setHighlight(position)}}}
            onDragLeave={()=>setHighlight(v=>v===position?null:v)}
            onDrop={e=>drop(e,position)}
            className={'rounded-lg border border-dashed px-3 py-2 transition '+(highlight===position?'border-amber-300 bg-amber-300/15':'border-white/10 bg-zinc-900/40')}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-zinc-500">{position===0?'Before first paragraph':position===paragraphs.length?'After final paragraph':'After paragraph '+position} · Drop block here</span>
              <button type="button" disabled={isDirty} onClick={()=>openNew('image',position)} className="text-xs font-semibold text-amber-300 hover:text-white disabled:opacity-40">+ Add here</button>
            </div>
            {(byPosition.get(position)||[]).map(block=>(
              <div key={block.id} draggable={!isDirty && !isPending} onDragStart={e=>dragStart(e,block.id)} onDragEnd={()=>{setDragging(null);setHighlight(null)}}
                className={'mt-2 flex flex-wrap items-center gap-3 rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 '+(dragging===block.id?'opacity-40':'')}>
                <span className="cursor-grab text-amber-300" title="Drag to move">⠿</span>
                <button type="button" onClick={()=>openEdit(block)} className="min-w-0 flex-1 text-left text-xs font-semibold text-zinc-100 hover:text-amber-300">
                  {isFaqMetadata(block.metadata)?'FAQ':DAILY_BLOCK_LABELS[block.block_type]}{block.heading?' · '+block.heading:''}
                  {block.body && <span className="mt-1 block truncate font-normal text-zinc-400">{block.body.slice(0,90)}</span>}
                </button>
                <select aria-label={'Move '+DAILY_BLOCK_LABELS[block.block_type]+' to paragraph'} disabled={isDirty||isPending} value={position} onChange={e=>move(block.id,Number(e.target.value))}
                  className="max-w-32 rounded border border-white/15 bg-black px-2 py-1.5 text-xs text-zinc-200">
                  {Array.from({length:paragraphs.length+1},(_,n)=><option key={n} value={n}>{n===0?'Before text':'After '+n}</option>)}
                </select>
                <button type="button" onClick={()=>openEdit(block)} className="text-xs font-semibold text-amber-300">Edit</button>
              </div>
            ))}
          </div>
          {position<paragraphs.length && <div className="mx-2 border-l-2 border-zinc-700 py-3 pl-4 text-xs leading-5 text-zinc-400">{paragraphs[position].replace(/\s+/g,' ').slice(0,180)}{paragraphs[position].length>180?'…':''}</div>}
        </div>
      ))}
    </div>
    <p className="mt-3 text-xs text-zinc-500">Magazine blocks are stored separately and are never inserted as destructive text tokens. Existing published articles continue to use the same renderer.</p>
    {mounted && typeof document !== 'undefined' && editForm ? createPortal(editForm,document.body) : null}
  </section>
}
