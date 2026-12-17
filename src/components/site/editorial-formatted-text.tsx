import { Fragment } from 'react'
import { splitEditorialParagraphs } from '@/lib/daily-paragraphs'

// A deliberately safe Markdown subset. React escapes all text; raw HTML is never injected.
function safeLink(url: string) {
  if (/^\/(?!\/)/.test(url)) return url
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? url : null
  } catch { return null }
}

function inline(text: string) {
  const pattern = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\([^\s)\n]+\))/g
  return text.split(pattern).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2,-2)}</strong>
    if (part.startsWith('*') && part.endsWith('*')) return <em key={index}>{part.slice(1,-1)}</em>
    const matched = /^\[([^\]\n]+)\]\(([^\s)\n]+)\)$/.exec(part)
    if (matched) {
      const href = safeLink(matched[2])
      if (href) return <a key={index} href={href} rel={href.startsWith('/') ? undefined : 'noopener noreferrer'} className="text-amber-300 underline underline-offset-4 hover:text-amber-200">{matched[1]}</a>
    }
    return <Fragment key={index}>{part}</Fragment>
  })
}

export function EditorialParagraph({text}:{text:string}) {
  const lines = text.split('\n')
  return <>{lines.map((line,i) => {
    const heading = /^(#{1,6})\s+(.+)$/.exec(line)
    if (heading) {
      const body = inline(heading[2])
      if (heading[1].length <= 2) return <h2 className="editorial-prose-heading" style={{ fontSize: "clamp(1.6rem, 2.4vw, 2rem)", fontWeight: 800, marginTop: "2rem" }} key={i}>{body}</h2>
      if (heading[1].length === 3) return <h3 className="editorial-prose-heading" style={{ fontSize: "1.4rem", fontWeight: 750 }} key={i}>{body}</h3>
      return <h4 className="editorial-prose-heading" key={i}>{body}</h4>
    }
    const bullet = /^[-*]\s+(.+)$/.exec(line)
    if (bullet) return <div className="editorial-prose-bullet" key={i}><span aria-hidden="true">•</span><span>{inline(bullet[1])}</span></div>
    const numbered = /^\d+\.\s+(.+)$/.exec(line)
    if (numbered) return <div className="editorial-prose-bullet" key={i}><span aria-hidden="true">{line.match(/^\d+/)?.[0]}.</span><span>{inline(numbered[1])}</span></div>
    const quote = /^>\s+(.+)$/.exec(line)
    if (quote) return <blockquote className="border-l-4 border-amber-300/70 pl-4 italic text-zinc-300" key={i}>{inline(quote[1])}</blockquote>
    return <p className="editorial-prose-line" key={i}>{inline(line)}</p>
  })}</>
}
export function EditorialFormattedText({text}:{text:string}) {
  return <div className="editorial-formatted-text">{splitEditorialParagraphs(text).map((paragraph,i)=><div className="editorial-prose-block" key={i}><EditorialParagraph text={paragraph}/></div>)}</div>
}
