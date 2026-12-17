export type FaqItem={question:string;answer:string}
export function isFaqMetadata(metadata:unknown):boolean {
 return !!metadata && typeof metadata==='object' && !Array.isArray(metadata) && (metadata as Record<string,unknown>).kind==='faq'
}
export function readFaqItems(metadata:unknown):FaqItem[]{
 if(!isFaqMetadata(metadata))return []
 const items=(metadata as Record<string,unknown>).faq_items
 if(!Array.isArray(items))return []
 return items.filter(x=>x&&typeof x==='object'&&typeof x.question==='string'&&typeof x.answer==='string')
  .slice(0,12).map(x=>({question:x.question.trim().slice(0,240),answer:x.answer.trim().slice(0,3000)}))
  .filter(x=>x.question&&x.answer)
}
export function validateFaqItems(value:unknown):{items:FaqItem[];error?:string}{
 if(!Array.isArray(value)||value.length<1||value.length>12)return {items:[],error:'Add between 1 and 12 FAQ questions.'}
 const items:FaqItem[]=[]
 const seen=new Set<string>()
 for(const entry of value) {
  if(!entry || typeof entry!=='object' || typeof entry.question!=='string'||typeof entry.answer!=='string')
   return {items:[],error:'Each FAQ needs a question and an answer.'}
  const question=entry.question.trim(),answer=entry.answer.trim()
  if(!question||!answer)return {items:[],error:'Complete both the question and answer for every FAQ.'}
  if(question.length>240||answer.length>3000)return {items:[],error:'FAQ questions must stay under 240 characters and answers under 3,000 characters.'}
  const normalized=question.toLocaleLowerCase().replace(/\s+/g,' ')
  if(seen.has(normalized))return {items:[],error:'Remove duplicate FAQ questions.'}
  seen.add(normalized)
  items.push({question,answer})
 }
 return {items}
}
