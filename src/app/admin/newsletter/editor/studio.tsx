'use client'
import {useState} from 'react'
import {kinds,defaultDesign,parseDesign,renderNewsletter, type Design,type Block,type Kind} from '@/lib/newsletter-design'
import {saveDesign} from './actions'
import {ContentPicker} from './content-picker'
import {MediaPicker} from './media-picker'
import type {NewsletterContent} from '@/lib/newsletter-content'
type Edition={id:string,title:string,subject:string,status:string,body:string,design:unknown}
const field='w-full rounded border border-white/20 bg-[#101317] px-3 py-2 text-white'
const btn='rounded border border-white/20 px-3 py-2 text-sm hover:border-amber-300'
function make(kind:Kind,text=''):Block{return {id:crypto.randomUUID(),kind,text,url:'',image:'',align:'left'}}
export function Studio({edition,content}:{edition:Edition|null,content:{items:NewsletterContent[],unavailable:string[]}}){
 const [title,setTitle]=useState(edition?.title??'The Evolution Brief')
 const [subject,setSubject]=useState(edition?.subject??'')
 const [design,setDesign]=useState<Design>(()=>parseDesign(edition?.design)??{...defaultDesign,blocks:edition?.body?[{id:'legacy',kind:'text',text:edition.body,url:'',image:'',align:'left'}]:[]})
 const [selected,setSelected]=useState<string|null>(null)
 const [mobile,setMobile]=useState(false)
 const [drag,setDrag]=useState<string|null>(null)
 const [status,setStatus]=useState(edition?.status??'draft')
 const active=design.blocks.find(b=>b.id===selected)
 const update=(patch:Partial<Block>)=>setDesign(d=>({...d,blocks:d.blocks.map(b=>b.id===selected?{...b,...patch}:b)}))
 function add(kind:Kind){if(design.blocks.length>=60)return;const b=make(kind);setDesign(d=>({...d,blocks:[...d.blocks,b]}));setSelected(b.id)}
 function insert(item:NewsletterContent){if(design.blocks.length>=60)return;const b={...make(item.kind,item.title),url:item.url,image:item.image};setDesign(d=>({...d,blocks:[...d.blocks,b]}));setSelected(b.id)}
 function chooseImage(url:string){if(active&&['image','article','video','discussion','vault','product'].includes(active.kind)){update({image:url});return}if(design.blocks.length>=60)return;const b={...make('image'),image:url};setDesign(d=>({...d,blocks:[...d.blocks,b]}));setSelected(b.id)}
 function move(id:string,to:number){setDesign(d=>{const from=d.blocks.findIndex(b=>b.id===id);if(from<0||to<0||to>=d.blocks.length)return d;const blocks=[...d.blocks];const [b]=blocks.splice(from,1);blocks.splice(to,0,b);return {...d,blocks}})}
 function template(name:string){if(design.blocks.length&&!window.confirm('Replace current blocks with this template?'))return;setDesign(d=>({...d,blocks:[make('heading',name),make('text','Write your opening insight here.'),make('divider'),make('heading','The weekly strategy'),make('text','Add a practical action.'),make('article','Featured from Evo Daily'),make('quote','The evolution challenge')]}));setSelected(null)}
 return <form action={saveDesign} className="grid gap-5">
 <input type="hidden" name="id" value={edition?.id??''}/><input type="hidden" name="design" value={JSON.stringify(design)}/>
 <div className="grid gap-3 md:grid-cols-2"><label>Edition title<input name="title" required maxLength={180} className={field} value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Email subject<input name="subject" required maxLength={180} className={field} value={subject} onChange={e=>setSubject(e.target.value)}/></label><label>Preheader<input className={field} maxLength={180} value={design.preheader} onChange={e=>setDesign(d=>({...d,preheader:e.target.value}))}/></label><label>Status<select name="status" className={field} value={status} onChange={e=>setStatus(e.target.value)}><option value="draft">Draft</option><option value="ready">Ready for review</option><option value="archived">Archived</option></select></label></div>
 <div className="flex flex-wrap items-center gap-3"><label>Theme <select className={field} value={design.theme} onChange={e=>setDesign(d=>({...d,theme:e.target.value==='light'?'light':'dark'}))}><option value="dark">Cinematic dark</option><option value="light">Editorial light</option></select></label><label>Accent <input type="color" value={design.accent} onChange={e=>setDesign(d=>({...d,accent:e.target.value}))}/></label><label>Template <select className={field} defaultValue="" onChange={e=>{if(e.target.value)template(e.target.value);e.target.value=''}}><option value="">Choose template</option>{['The Evolution Brief','Evo Intelligence','The Weekend Challenge','Evo Exclusive'].map(t=><option key={t}>{t}</option>)}</select></label></div>
 <div className="grid gap-4 xl:grid-cols-[minmax(220px,1fr)_minmax(0,2fr)]">
 <aside className="grid content-start gap-4 border border-white/10 bg-zinc-900 p-4"><h2 className="font-bold">Content blocks</h2><div className="grid grid-cols-2 gap-2">{kinds.map(k=><button type="button" className={btn} key={k} onClick={()=>add(k)}>+ {k}</button>)}</div>
 <ContentPicker items={content.items} unavailable={content.unavailable} onInsert={insert}/><MediaPicker onChoose={chooseImage}/><h2 className="font-bold">Block order</h2><div className="grid gap-2">{design.blocks.map((b,i)=><div key={b.id} draggable onDragStart={()=>setDrag(b.id)} onDragEnd={()=>setDrag(null)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(drag)move(drag,i);setDrag(null)}} className={'flex flex-wrap gap-1 border p-2 '+(selected===b.id?'border-amber-300':'border-white/10')}><button type="button" className="min-w-0 flex-1 truncate text-left" onClick={()=>setSelected(b.id)}>{i+1}. {b.kind}: {b.text||'Untitled'}</button><button type="button" aria-label="Move up" disabled={i===0} onClick={()=>move(b.id,i-1)}>↑</button><button type="button" aria-label="Move down" disabled={i===design.blocks.length-1} onClick={()=>move(b.id,i+1)}>↓</button></div>)}</div>
 {active&&<div className="grid gap-3"><h2 className="font-bold">Edit {active.kind}</h2><label>Content<textarea className={field} rows={5} maxLength={8000} value={active.text} onChange={e=>update({text:e.target.value})}/></label><label>Link URL (HTTPS)<input className={field} value={active.url} onChange={e=>update({url:e.target.value})}/></label><label>Image URL (HTTPS)<input className={field} value={active.image} onChange={e=>update({image:e.target.value})}/></label><label>Alignment<select className={field} value={active.align} onChange={e=>update({align:e.target.value as Block['align']})}><option>left</option><option>center</option><option>right</option></select></label><div className="flex gap-2"><button type="button" className={btn} onClick={()=>{if(design.blocks.length>=60)return;const copy={...active,id:crypto.randomUUID()};setDesign(d=>({...d,blocks:[...d.blocks,copy]}));setSelected(copy.id)}}>Duplicate</button><button type="button" className={btn} onClick={()=>{setDesign(d=>({...d,blocks:d.blocks.filter(b=>b.id!==selected)}));setSelected(null)}}>Delete</button></div></div>}</aside>
 <section className="min-w-0 border border-white/10 bg-zinc-900 p-4"><div className="mb-3 flex flex-wrap justify-between gap-2"><h2 className="font-bold">Live email preview</h2><div className="flex gap-2"><button type="button" className={btn} aria-pressed={!mobile} onClick={()=>setMobile(false)}>Desktop</button><button type="button" className={btn} aria-pressed={mobile} onClick={()=>setMobile(true)}>Mobile</button></div></div><iframe title="Newsletter email preview" sandbox="" referrerPolicy="no-referrer" srcDoc={renderNewsletter(title,design)} className="mx-auto block h-[720px] w-full bg-white" style={{maxWidth:mobile?375:640}}/></section>
 </div>
 <button className="button-primary px-5 py-3">Save newsletter design</button><p className="text-sm text-zinc-400">Draft only. Email delivery and subscriber links are not connected.</p>
 </form>
}
