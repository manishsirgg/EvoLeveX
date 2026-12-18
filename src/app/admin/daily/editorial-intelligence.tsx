'use client'
import {useMemo, useState} from 'react'
import type {EditorialSuggestion} from '@/lib/admin-editorial-suggestions'

export function EditorialIntelligence({title,body,metaTitle,description,focusKeyword,featuredImagePresent,suggestions,onAddLink,currentSlug}:{
 title:string;body:string;metaTitle:string;description:string;focusKeyword:string;featuredImagePresent:boolean;suggestions:EditorialSuggestion[];onAddLink:(markdown:string)=>void;currentSlug:string
}) {
 const [tab,setTab]=useState<'seo'|'links'>('seo')
 const [filter,setFilter]=useState('')
 const words=body.trim()?body.trim().split(/\s+/).length:0
 const stripped=body.replace(/\[[^\]]+\]\([^)]+\)/g,'').replace(/[#*>_\-\d]/g,'')
 const headings=[...body.matchAll(/^#{2,3}\s+(.+)$/gm)]
 const sentences=stripped.split(/[.!?]+(?:\s|$)/).map(x=>x.trim()).filter(Boolean)
 const longSentences=sentences.filter(s=>s.split(/\s+/).length>28).length
 const paragraphs=body.split(/\n\s*\n/).filter(s=>s.trim())
 const longParagraphs=paragraphs.filter(p=>p.split(/\s+/).length>130).length
 const key=focusKeyword.trim().toLowerCase()
 const normalize=(value:string)=>value.toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ')
 const targetPhrase=normalize(key)
 const nearBeginning=normalize(title+' '+body.slice(0,900))
 const focusFound=Boolean(targetPhrase) && nearBeginning.includes(targetPhrase)
 const internalLinks=[...body.matchAll(/\]\((\/[^)]+|https?:\/\/(?:www\.)?evolevex\.com\/[^)]+)\)/gi)].length
 const checks=[
   {ok:!!title.trim()&&title.trim().length<=70,text:'Clear article title (ideally under 70 characters)'},
   {ok:!!metaTitle.trim()&&metaTitle.trim().length<=65,text:'SEO title set (aim for roughly 50–65 characters)'},
   {ok:description.length>=110&&description.length<=165,text:'Meta description roughly 110–165 characters'},
   {ok:headings.some(h=>h[0].startsWith('## ')),text:'At least one H2 heading'},
   {ok:words>=500,text:'Substantial article content (500+ words where appropriate)'},
   {ok:internalLinks>=1,text:'At least one relevant internal link'},
   {ok:featuredImagePresent,text:'Featured image provided'},
   ...(key?[{ok:focusFound,text:'Focus phrase naturally appears near the beginning'}]:[]),
 ]
 const vocab=useMemo(()=>new Set((title+' '+body.slice(0,2800)).toLowerCase().match(/[a-z]{4,}/g)||[]),[title,body])
 const scored=useMemo(()=>suggestions.filter(x=>x.href!==('/daily/'+currentSlug)).map(item=>{
   const terms=(item.title.toLowerCase().match(/[a-z]{4,}/g)||[]).filter(t=>!['with','from','that','your','this','what','more','into','when','have','life','evole vex'].includes(t))
   return {...item,score:terms.filter(t=>vocab.has(t)).length}
 }).filter(item=>!filter||item.kind.toLowerCase()===filter.toLowerCase())
 .sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title)).slice(0,15),[suggestions,currentSlug,vocab,filter])
 return <section className="mt-6 rounded-xl border border-white/10 bg-zinc-950/70 p-5" aria-labelledby="editor-intelligence-title">
  <h3 id="editor-intelligence-title" className="text-xl font-semibold text-white">Editorial intelligence</h3>
  <p className="mt-2 text-xs leading-5 text-zinc-400">Live editorial guidance. Recommendations are based on keyword overlap, not AI-generated claims or guaranteed rankings.</p>
  <div className="mt-4 flex gap-2">
   <button type="button" onClick={()=>setTab('seo')} className={'rounded-lg px-4 py-2 text-sm font-bold '+(tab==='seo'?'bg-amber-300 text-black':'border border-white/10 text-zinc-200')}>SEO & readability</button>
   <button type="button" onClick={()=>setTab('links')} className={'rounded-lg px-4 py-2 text-sm font-bold '+(tab==='links'?'bg-amber-300 text-black':'border border-white/10 text-zinc-200')}>Smart internal links</button>
  </div>
  {tab==='seo'?<div className="mt-5 grid gap-5 xl:grid-cols-2">
    <div><strong className="text-sm text-white">Search readiness · {checks.filter(c=>c.ok).length}/{checks.length} checks</strong>
      <div className="mt-3 space-y-2">{checks.map(c=><p key={c.text} className="flex items-start gap-2 text-xs leading-5 text-zinc-300"><span className={c.ok?'text-emerald-300':'text-amber-300'}>{c.ok?'✓':'○'}</span>{c.text}</p>)}</div>
      <p className="mt-3 text-xs text-zinc-500">SEO title: {metaTitle.length} characters · Description: {description.length} characters.</p>
      {key&&<p className="mt-3 rounded-lg border border-amber-300/20 bg-black/20 p-3 text-xs leading-5 text-zinc-300">Checking focus phrase: <strong className="text-amber-200">“{focusKeyword.trim()}”</strong>. {focusFound?'It appears naturally near the beginning.':'Use this exact phrase naturally in the title or opening paragraph, or change the first entry under SEO Keywords to a phrase that better reflects your article.'} This is an advisory check, not a publishing restriction.</p>}
    </div>
    <div><strong className="text-sm text-white">Readability diagnostics</strong>
      <div className="mt-3 grid grid-cols-2 gap-2">
       {[[words,'Words'],[paragraphs.length,'Paragraphs'],[headings.length,'Subheadings'],[internalLinks,'Internal links']].map(([value,label])=><div key={String(label)} className="rounded border border-white/10 p-3"><strong className="text-lg text-white">{value}</strong><p className="text-xs text-zinc-400">{label}</p></div>)}
      </div>
      <p className="mt-3 text-xs leading-5 text-zinc-300">{longSentences?longSentences+' sentences exceed 28 words. Consider shortening some.':'Sentence lengths look manageable.'}</p>
      <p className="mt-1 text-xs leading-5 text-zinc-300">{longParagraphs?longParagraphs+' paragraphs exceed 130 words. Consider dividing them.':'Paragraph length looks manageable.'}</p>
      <p className="mt-3 text-xs text-zinc-500">These checks offer editing guidance, not a clinical readability score or a Google ranking prediction.</p>
    </div>
   </div>:
   <div className="mt-5">
    <div className="flex flex-wrap gap-2">{['','Daily','TV','Vault','Store','Circle'].map(kind=><button key={kind} type="button" onClick={()=>setFilter(kind)} className={'rounded border px-3 py-1.5 text-xs '+(filter===kind?'border-amber-300 text-amber-200':'border-white/10 text-zinc-400')}>{kind||'All'}</button>)}</div>
    <p className="mt-3 text-xs text-zinc-400">Suggestions are drawn from active EvoLeveX content. Select Insert to append an editable internal link; position it wherever it reads naturally.</p>
    <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">{scored.map(item=><div key={item.kind+item.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-white/10 p-3">
     <div className="min-w-0 flex-1"><span className="text-[10px] font-bold uppercase tracking-widest text-amber-300">{item.kind}{item.score>0?' · Related topics':''}</span><p className="truncate text-sm text-zinc-100">{item.title}</p></div>
     <button type="button" onClick={()=>onAddLink('['+item.title.replace(/[\[\]]/g,'')+']('+item.href+')')} className="rounded bg-amber-300 px-3 py-2 text-xs font-bold text-black">Insert link</button>
    </div>)}{!scored.length&&<p className="text-sm text-zinc-400">No matching recommendations available.</p>}</div>
   </div>}
 </section>
}
