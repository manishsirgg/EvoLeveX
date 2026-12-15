export const kinds=['heading','text','quote','image','button','divider','article','video','discussion','vault','product'] as const
export type Kind=typeof kinds[number]
export type Block={id:string,kind:Kind,text:string,url:string,image:string,align:'left'|'center'|'right',bold?:boolean,italic?:boolean,underline?:boolean,fontSize?:number}
export type Design={accent:string,theme:'dark'|'light',preheader:string,blocks:Block[]}
export const defaultDesign:Design={accent:'#e1b94f',theme:'dark',preheader:'',blocks:[]}
export function safeUrl(value:string){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}}
export function parseDesign(raw:unknown):Design|null{
 if(!raw||typeof raw!=='object')return null
 const d=raw as Design
 if(!/^#[0-9a-f]{6}$/i.test(d.accent)||!['dark','light'].includes(d.theme)||typeof d.preheader!=='string'||d.preheader.length>180||!Array.isArray(d.blocks)||d.blocks.length>60)return null
 const ids=new Set<string>()
 for(const b of d.blocks){
 if(!b||typeof b.id!=='string'||b.id.length>80||ids.has(b.id)||!kinds.includes(b.kind)||typeof b.text!=='string'||b.text.length>8000||typeof b.url!=='string'||typeof b.image!=='string'||b.url.length>2000||b.image.length>2000||(b.url&&!safeUrl(b.url))||(b.image&&!safeUrl(b.image))||!['left','center','right'].includes(b.align))return null
 if([b.bold,b.italic,b.underline].some(v=>v!==undefined&&typeof v!=='boolean')||(b.fontSize!==undefined&&(!Number.isInteger(b.fontSize)||b.fontSize<12||b.fontSize>36)))return null
 ids.add(b.id)
 }
 return {accent:d.accent,theme:d.theme,preheader:d.preheader,blocks:d.blocks.map(({id,kind,text,url,image,align,bold,italic,underline,fontSize})=>({id,kind,text,url,image,align,bold:!!bold,italic:!!italic,underline:!!underline,fontSize:fontSize??16}))}
}
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]??c))
export function renderNewsletter(title:string,d:Design){
 const bg=d.theme==='dark'?'#101317':'#ffffff',fg=d.theme==='dark'?'#f1f2f4':'#171717'
 const rows=d.blocks.map(b=>{
 const t=esc(b.text).replace(/\n/g,'<br>'),u=esc(safeUrl(b.url)),img=esc(safeUrl(b.image))
 const picture=img?'<img src="'+img+'" alt="'+esc(b.text.slice(0,120))+'" width="560" style="display:block;width:100%;max-width:560px;height:auto;border:0;margin:0 auto 12px">':''
 let content=t
 if(b.kind==='heading')content='<h2 style="font-size:26px;line-height:1.2;color:'+d.accent+'">'+t+'</h2>'
 else if(b.kind==='quote')content='<blockquote style="border-left:3px solid '+d.accent+';padding:12px;margin:0">'+t+'</blockquote>'
 else if(b.kind==='divider')content='<hr style="border:0;border-top:1px solid #888888">'
 else if(b.kind==='image')content=picture+t
 else if(b.kind==='button')content=u?'<a href="'+u+'" style="display:inline-block;background:'+d.accent+';color:#111111;padding:12px 22px;text-decoration:none;font-weight:bold">'+t+'</a>':t
 else if(['article','video','discussion','vault','product'].includes(b.kind))content=picture+'<strong>'+t+'</strong>'+(u?'<p><a style="color:'+d.accent+'" href="'+u+'">Explore on EvoLeveX →</a></p>':'')
 const style=(b.bold?'font-weight:bold;':'')+(b.italic?'font-style:italic;':'')+(b.underline?'text-decoration:underline;':'')+(b.fontSize&&Number.isInteger(b.fontSize)&&b.fontSize>=12&&b.fontSize<=36?'font-size:'+b.fontSize+'px;':'')
 return '<tr><td style="padding:12px 20px;text-align:'+b.align+';overflow-wrap:anywhere;'+style+'">'+content+'</td></tr>'
 }).join('')
 return '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#e5e5e5"><div style="display:none;max-height:0;overflow:hidden">'+esc(d.preheader)+'</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:'+bg+';color:'+fg+';font:16px/1.6 Arial,sans-serif"><tr><td style="padding:24px;text-align:center;border-bottom:2px solid '+d.accent+'"><strong style="color:'+d.accent+'">EvoLeveX</strong><h1>'+esc(title)+'</h1></td></tr>'+rows+'<tr><td style="padding:24px;text-align:center;border-top:1px solid #888888">Evolve. Elevate. Excel.<br><small>Preview only — unsubscribe link added by delivery integration.</small></td></tr></table></td></tr></table></body></html>'
}
export function plainText(d:Design){return d.blocks.map(b=>[b.text,b.url].filter(Boolean).join('\n')).join('\n\n')}
