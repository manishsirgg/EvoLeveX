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
 const dark=d.theme==='dark',bg=dark?'#101317':'#ffffff',fg=dark?'#f1f2f4':'#171717',muted=dark?'#b9c0cb':'#525965',panel=dark?'#1a2028':'#f4f5f7',line=dark?'#343b46':'#d9dde3',accent=d.accent,linkColor=dark?accent:'#755608'
 const logo='https://www.evolevex.com/brand/evolevex-social-logo.png'
 const labels:Partial<Record<Kind,[string,string]>>={article:['EVO DAILY','Read article'],video:['EVO TV','Watch video'],discussion:['EVO CIRCLE','Join discussion'],vault:['EVO VAULT','Explore resource'],product:['EVO STORE','View product']}
 const rows=d.blocks.map(b=>{
 const t=esc(b.text).replace(/\n{2,}/g,'<br><br>').replace(/(?<!<br>)\n/g,'<br>'),u=esc(safeUrl(b.url)),img=esc(safeUrl(b.image))
 const width=b.kind==='vault'?260:b.kind==='product'?300:552
 const picture=img?'<img src="'+img+'" alt="'+esc(b.text.slice(0,120)||'EvoLeveX editorial image')+'" width="'+width+'" style="display:block;width:100%;max-width:'+width+'px;height:auto;border:0;border-radius:8px;margin:0 auto">':''
 const style=(b.bold?'font-weight:bold;':'')+(b.italic?'font-style:italic;':'')+(b.underline?'text-decoration:underline;':'')+(b.fontSize&&Number.isInteger(b.fontSize)&&b.fontSize>=12&&b.fontSize<=36?'font-size:'+b.fontSize+'px;':'')
 let content=t
 if(b.kind==='heading')content='<h2 style="margin:0;font-size:'+(b.fontSize&&b.fontSize!==16?b.fontSize:24)+'px;line-height:1.3;color:'+linkColor+';letter-spacing:-0.4px">'+t+'</h2>'
 else if(b.kind==='quote')content='<blockquote style="background:'+panel+';border-left:3px solid '+accent+';padding:16px 18px;margin:0;font-style:italic;color:'+fg+'">'+t+'</blockquote>'
 else if(b.kind==='divider')content='<hr style="border:0;border-top:1px solid '+line+';margin:0">'
 else if(b.kind==='image')content=picture+(t?'<p style="margin:8px 0 0;font-size:13px;color:'+muted+'">'+t+'</p>':'')
 else if(b.kind==='button')content=u?'<a href="'+u+'" style="display:inline-block;background:'+accent+';color:#111111;padding:14px 24px;text-decoration:none;font-weight:bold;border-radius:6px">'+t+'</a>':t
 else if(labels[b.kind]){
 const [label,cta]=labels[b.kind]!
 content='<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:'+panel+';border:1px solid '+line+';border-radius:10px"><tr><td style="padding:16px;text-align:'+b.align+'"><p style="margin:0 0 12px;color:'+linkColor+';font-size:11px;font-weight:bold;letter-spacing:1.5px">'+label+'</p>'+(picture?(u?'<a href="'+u+'">'+picture+'</a>':picture):'')+'<p style="margin:12px 0;font-size:18px;line-height:1.4;font-weight:bold;color:'+fg+'">'+t+'</p>'+(u?'<a href="'+u+'" style="display:inline-block;color:'+linkColor+';font-weight:bold;font-size:14px;text-decoration:underline">'+cta+' →</a>':'')+'</td></tr></table>'
 }
 const padding=b.kind==='heading'?'18px 24px 4px':b.kind==='divider'?'10px 24px':b.kind==='text'?'8px 24px 12px':'12px 24px'
 return '<tr><td style="padding:'+padding+';text-align:'+b.align+';overflow-wrap:anywhere;'+style+'">'+content+'</td></tr>'
 }).join('')
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#0b0d10"><div style="display:none;max-height:0;overflow:hidden">'+esc(d.preheader)+'</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#0b0d10"><tr><td align="center" style="padding:16px 0"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="'+bg+'" style="max-width:600px;background:'+bg+';color:'+fg+';font:16px/1.6 Arial,Helvetica,sans-serif;border:1px solid '+line+'"><tr><td align="center" style="padding:22px 24px 18px;border-top:4px solid '+accent+';border-bottom:1px solid '+line+'"><a href="https://www.evolevex.com" style="text-decoration:none"><img src="'+logo+'" width="64" height="64" alt="EvoLeveX" style="display:block;border:0;margin:0 auto 10px"></a><div style="font-size:11px;letter-spacing:2px;color:'+linkColor+';font-weight:bold">EVOLEVEX • WEEKLY BRIEFING</div><h1 style="margin:10px 0 6px;font-size:28px;line-height:1.2;letter-spacing:-0.6px;color:'+fg+'">'+esc(title)+'</h1><div style="font-size:13px;color:'+muted+'">Sharper thinking. Stronger habits. Higher standards.</div></td></tr>'+rows+'<tr><td align="center" style="padding:24px;background:'+panel+';border-top:2px solid '+accent+';font-size:13px;color:'+muted+'"><strong style="color:'+linkColor+';font-size:16px">Evolve. Elevate. Excel.</strong><p style="margin:12px 0"><a href="https://www.evolevex.com/daily" style="color:'+fg+'">Daily</a> &nbsp;·&nbsp; <a href="https://www.evolevex.com/tv" style="color:'+fg+'">TV</a> &nbsp;·&nbsp; <a href="https://www.evolevex.com/circle" style="color:'+fg+'">Circle</a> &nbsp;·&nbsp; <a href="https://www.evolevex.com/vault" style="color:'+fg+'">Vault</a> &nbsp;·&nbsp; <a href="https://www.evolevex.com/store" style="color:'+fg+'">Store</a></p><p style="margin:10px 0"><a href="https://www.evolevex.com" style="color:'+linkColor+'">www.evolevex.com</a></p><small>Preview only — unsubscribe link added by delivery integration.</small></td></tr></table></td></tr></table></body></html>'
}
export function plainText(d:Design){return d.blocks.map(b=>[b.text,b.url].filter(Boolean).join('\n')).join('\n\n')}
