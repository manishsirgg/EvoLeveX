'use client'

import { splitEditorialParagraphs } from '@/lib/daily-paragraphs'

const tools = [
  ['H2','Section heading'],['❝','Pull quote'],['▧','Editorial image'],
  ['✦','Callout'],['▶','Evo TV'],['◇','Evo Vault'],
  ['▣','Evo Store'],['↗','Affiliate'],['➜','CTA'],['—','Divider'],
] as const

export function DraftMagazineStarter({ content, disabled }: { content: string; disabled: boolean }) {
  const paragraphs = splitEditorialParagraphs(content)
  return (
    <section id="magazine-step" aria-labelledby="draft-magazine-title" className="mt-6 rounded-xl border border-amber-300/35 bg-gradient-to-br from-amber-300/10 via-zinc-950 to-zinc-950 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-amber-300">Magazine composition · Step 3</p>
          <h3 id="draft-magazine-title" className="mt-2 text-xl font-semibold text-white">Your magazine tools are here</h3>
        </div>
        <span className="rounded-lg border border-amber-300/35 px-3 py-2 text-xs font-semibold text-amber-100">{paragraphs.length} paragraph positions</span>
      </div>
      <p className="mt-3 text-sm leading-6 text-zinc-300">
        On a brand-new article, blocks need a saved draft ID before images, video links and placement changes can be stored safely.
        Use the button below: it saves your article <strong>as a private draft</strong> and opens the drag-and-drop composer in the same editor screen.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        {tools.map(([symbol,name])=>
          <div key={name} className="rounded-lg border border-white/15 bg-black/35 px-3 py-3 text-center" title={'Available after saving your first draft'}>
            <span className="block text-xl font-bold text-amber-300" aria-hidden="true">{symbol}</span>
            <span className="mt-1 block text-xs font-semibold text-zinc-200">{name}</span>
          </div>
        )}
      </div>
      <button type="submit" name="intent" value="compose" disabled={disabled}
        className="button-primary mt-5 w-full rounded-lg px-5 py-3.5 text-sm font-bold disabled:opacity-50">
        Save Draft &amp; Open Drag-and-Drop Magazine Studio →
      </button>
      <p className="mt-3 text-xs leading-5 text-zinc-400">
        Your article will <strong className="text-white">not</strong> go public. Once the draft opens, move blocks between paragraphs by dragging or selecting positions. For the best layout, complete your article text before arranging blocks.
      </p>
    </section>
  )
}
