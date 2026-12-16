export const sources=['newsletter','homepage','footer','daily','tv','circle','vault','store','sidebar','account'] as const
export type NewsletterSource=typeof sources[number]
export function audienceSource(value:unknown){return sources.find(s=>s===value)??null}
export function csvCell(value:unknown){const raw=String(value??'');const safe=/^[\s]*[=+@\-]|^[\t\r\n]/.test(raw)?"'"+raw:raw;return '"'+safe.replaceAll('"','""')+'"'}
export function providerStats(raw:unknown){
 if(!raw||typeof raw!=='object')return null
 const x=raw as Record<string,unknown>, stats:Record<string,number>={}
 for(const k of ['sent','delivered','uniqueViews','uniqueClicks','clickers','hardBounces','softBounces','unsubscriptions','complaints']){
 const v=x[k];if(typeof v==='number'&&Number.isSafeInteger(v)&&v>=0)stats[k]=v
 }
 return Object.keys(stats).length?stats:null
}
