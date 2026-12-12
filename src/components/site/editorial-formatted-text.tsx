import {Fragment} from 'react'
import {splitEditorialParagraphs} from '@/lib/daily-paragraphs'

// Deliberately limited Markdown subset. React escapes text; no raw HTML or arbitrary URLs.
function inline(text:string){
 return text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g).map((part,i)=>part.startsWith('**')&&part.endsWith('**')?<strong key={i}>{part.slice(2,-2)}</strong>:part.startsWith('*')&&part.endsWith('*')&&part.length>2?<em key={i}>{part.slice(1,-1)}</em>:<Fragment key={i}>{part}</Fragment>)
}
export function EditorialParagraph({text}:{text:string}){
 const lines=text.split('\n')
 return <>{lines.map((line,i)=>{
  const heading=/^#{1,6}\s+(.+)$/.exec(line)
  if(heading)return <h3 className="editorial-prose-heading" key={i}>{inline(heading[1])}</h3>
  const bullet=/^[-*]\s+(.+)$/.exec(line)
  if(bullet)return <div className="editorial-prose-bullet" key={i}><span aria-hidden="true">•</span><span>{inline(bullet[1])}</span></div>
  return <p className="editorial-prose-line" key={i}>{inline(line)}</p>
 })}</>
}
export function EditorialFormattedText({text}:{text:string}){
 return <div className="editorial-formatted-text">{splitEditorialParagraphs(text).map((paragraph,i)=><div className="editorial-prose-block" key={i}><EditorialParagraph text={paragraph}/></div>)}</div>
}
