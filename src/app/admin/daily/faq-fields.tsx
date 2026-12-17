'use client'
import {useState} from 'react'
import type {FaqItem} from '@/lib/daily-faq'
const field='mt-1.5 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-zinc-100 focus:border-amber-300 focus:outline-none'
export function FaqFields({value,onChange}:{value:FaqItem[];onChange:(value:FaqItem[])=>void}) {
 const [pasteMode,setPasteMode]=useState(false)
 const [bulk,setBulk]=useState('')
 const [notice,setNotice]=useState('')
 function patch(index:number,key:keyof FaqItem,text:string){onChange(value.map((item,i)=>i===index?{...item,[key]:text}:item))}
 function importPairs(){
   // Each pair uses "Q: ..." then "A: ..." and may span multiple lines.
   const rows=bulk.trim().split(/\n(?=Q(?:uestion)?\s*[:.]\s*)/i).map(s=>s.trim()).filter(Boolean)
   const pairs=rows.map(row=>{
     const m=/^Q(?:uestion)?\s*[:.]\s*([^\n]+)\nA(?:nswer)?\s*[:.]\s*([\s\S]+)$/i.exec(row)
     return m?{question:m[1].trim(),answer:m[2].trim()}:null
   })
   if(!pairs.length||pairs.some(x=>!x)){setNotice('Use Q: your question on one line and A: your answer on the next, repeating for each item.');return}
   const next=[...value.filter(x=>x.question.trim()||x.answer.trim()),...pairs.filter((x):x is FaqItem=>!!x)]
   if(next.length>12){setNotice('A FAQ block supports up to 12 questions.');return}
   onChange(next);setBulk('');setPasteMode(false);setNotice('Questions imported. Review them before publishing.')
 }
 return <div className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-4">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <div><p className="text-xs font-bold uppercase tracking-widest text-amber-300">Frequently asked questions</p><p className="mt-1 text-xs text-zinc-400">Add clear, unique answers. These will appear as expandable FAQs in the article.</p></div>
   <button type="button" onClick={()=>setPasteMode(v=>!v)} className="text-xs font-semibold text-amber-200 underline underline-offset-4">Paste Q&A pairs</button>
  </div>
  {pasteMode&&<div className="mt-3"><textarea className={field+' min-h-28'} value={bulk} onChange={e=>setBulk(e.target.value)} placeholder={'Q: Why does rejection hurt?\nA: Rejection can challenge self-esteem and trigger rumination.\nQ: How do I move forward?\nA: Accept the decision and refocus on meaningful activities.'}/><button type="button" onClick={importPairs} className="mt-2 rounded bg-amber-300 px-4 py-2 text-xs font-semibold text-black">Import questions</button></div>}
  {notice&&<p role="status" className="mt-3 text-xs text-amber-200">{notice}</p>}
  <div className="mt-3 space-y-3">{value.map((item,i)=><div key={i} className="rounded-lg border border-white/10 bg-black/25 p-3">
   <div className="mb-2 flex items-center justify-between"><strong className="text-xs text-white">Question {i+1}</strong><button type="button" onClick={()=>onChange(value.filter((_,j)=>i!==j))} className="text-xs text-rose-300">Remove</button></div>
   <label className="block text-xs font-semibold text-zinc-300">Question<input className={field} maxLength={240} value={item.question} onChange={e=>patch(i,'question',e.target.value)} placeholder="What are the signs of emotional dependency?"/></label>
   <label className="mt-3 block text-xs font-semibold text-zinc-300">Answer<textarea className={field+' min-h-24'} rows={3} maxLength={3000} value={item.answer} onChange={e=>patch(i,'answer',e.target.value)} placeholder="Explain the answer clearly and accurately..."/></label>
   <div className="mt-2 flex gap-2">
    <button type="button" disabled={i===0} onClick={()=>{const a=[...value];[a[i-1],a[i]]=[a[i],a[i-1]];onChange(a)}} className="text-xs text-zinc-300 disabled:opacity-30">↑ Move up</button>
    <button type="button" disabled={i===value.length-1} onClick={()=>{const a=[...value];[a[i+1],a[i]]=[a[i],a[i+1]];onChange(a)}} className="text-xs text-zinc-300 disabled:opacity-30">↓ Move down</button>
   </div>
  </div>)}</div>
  <button type="button" disabled={value.length>=12} onClick={()=>onChange([...value,{question:'',answer:''}])} className="mt-3 rounded-lg border border-amber-300/40 px-4 py-2 text-xs font-semibold text-amber-200 disabled:opacity-40">+ Add question</button>
  <p className="mt-2 text-xs text-zinc-500">Recommended: 3–6 useful FAQs; maximum 12. Answers should be genuinely helpful, not keyword-stuffed.</p>
 </div>
}
