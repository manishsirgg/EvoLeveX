'use client'
import {Fragment,useState,type DragEvent} from 'react'
import {safeUrl,type Design,type Kind} from '@/lib/newsletter-design'
import type {NewsletterContent} from '@/lib/newsletter-content'
export type StudioDrag={type:'move',id:string}|{type:'kind',kind:Kind}|{type:'content',item:NewsletterContent}|{type:'image',url:string}
type Props={title:string,design:Design,mobile:boolean,selected:string|null,onSelect:(id:string)=>void,onEdit:(id:string,text:string)=>void,drag:StudioDrag|null,onDrag:(e:DragEvent,value:StudioDrag)=>void,onDragEnd:()=>void,onDrop:(to:number)=>void,onMove:(id:string,to:number)=>void}
export function VisualCanvas({title,design,mobile,selected,onSelect,onEdit,drag,onDrag,onDragEnd,onDrop,onMove}:Props){
 const [target,setTarget]=useState<number|null>(null)
 const dark=design.theme==='dark',fg=dark?'#f1f2f4':'#171717'
 function slot(i:number){return <div aria-label={'Drop at position '+(i+1)} onDragOver={e=>{if(drag){e.preventDefault();e.dataTransfer.dropEffect=drag.type==='move'?'move':'copy';setTarget(i)}}} onDragLeave={()=>setTarget(null)} onDrop={e=>{if(!drag)return;e.preventDefault();setTarget(null);onDrop(i)}} className={'flex min-h-5 items-center justify-center border border-dashed text-xs transition-colors '+(drag&&target===i?'min-h-12 border-sky-400 bg-sky-500/20 text-sky-300':drag?'min-h-9 border-sky-500/50 text-sky-400':'border-transparent text-transparent')}>{drag?'Drop here':''}</div>}
 return <div className="mx-auto w-full min-w-0 break-words" style={{maxWidth:mobile?375:600,background:dark?'#101317':'#ffffff',color:fg,fontFamily:'Arial,sans-serif'}}>
 <header className="border-b-2 p-5 text-center" style={{borderColor:design.accent}}><strong style={{color:design.accent}}>EvoLeveX</strong><h2 className="mt-3 text-2xl font-bold">{title}</h2></header>
 {!design.blocks.length&&<p className="p-6 text-center text-sm opacity-70">Drag a block here or click a block in the library to begin.</p>}
 {design.blocks.map((block,i)=><Fragment key={block.id}>{slot(i)}<article onClick={()=>onSelect(block.id)} className={'relative min-w-0 border p-2 '+(selected===block.id?'border-amber-400':'border-transparent hover:border-zinc-500')}>
 <div className="mb-2 flex flex-wrap items-center gap-2 text-xs" style={{color:fg}}><button type="button" draggable onDragStart={e=>onDrag(e,{type:'move',id:block.id})} onDragEnd={()=>{setTarget(null);onDragEnd()}} onClick={()=>onSelect(block.id)} className="cursor-grab rounded border border-zinc-500 px-2 py-1" aria-label={'Drag or select '+block.kind}>⠿ {block.kind}</button><span className="flex-1"/><button type="button" disabled={i===0} onClick={()=>onMove(block.id,i-1)} aria-label={'Move block '+(i+1)+' up'}>↑</button><button type="button" disabled={i===design.blocks.length-1} onClick={()=>onMove(block.id,i+1)} aria-label={'Move block '+(i+1)+' down'}>↓</button></div>
 <div className="px-2 py-2" style={{textAlign:block.align}}>
 {safeUrl(block.image)&&['image','article','video','discussion','vault','product'].includes(block.kind)&&
 // eslint-disable-next-line @next/next/no-img-element
 <img src={safeUrl(block.image)} alt={block.text.slice(0,120)} className="mx-auto mb-3 h-auto max-w-full" referrerPolicy="no-referrer"/>}
 {block.kind==='divider'?<hr className="border-zinc-500"/>:<textarea aria-label={'Edit '+block.kind+' block '+(i+1)} maxLength={8000} rows={Math.min(12,Math.max(2,Math.ceil(block.text.length/40)))} placeholder={block.kind==='image'?'Image caption (optional)':'Type '+block.kind+' here'} value={block.text} onFocus={()=>onSelect(block.id)} onChange={e=>onEdit(block.id,e.target.value)} className="block w-full resize-y border border-transparent bg-transparent p-1 outline-none focus:border-amber-400" style={{color:block.kind==='heading'?design.accent:block.kind==='button'?'#111':fg,background:block.kind==='button'?design.accent:undefined,textAlign:block.align,fontSize:block.kind==='heading'?26:block.fontSize??16,fontWeight:block.bold||block.kind==='heading'||block.kind==='button'?'bold':'normal',fontStyle:block.italic?'italic':'normal',textDecoration:block.underline?'underline':'none'}}/>}
 {['article','video','discussion','vault','product'].includes(block.kind)&&<p className="text-sm" style={{color:design.accent}}>Explore on EvoLeveX →</p>}
 </div></article></Fragment>)}{slot(design.blocks.length)}
 <footer className="border-t border-zinc-500 p-5 text-center text-sm">Evolve. Elevate. Excel.</footer></div>
}
