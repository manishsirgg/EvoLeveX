'use client'
import { ClipboardEvent, useEffect, useRef, useState } from 'react'
import { EditorialFormattedText } from '@/components/site/editorial-formatted-text'

type Props = { value: string; onChange(value: string): void; insertRequest?: {id:number; markdown:string} | null }
const toolClass = 'rounded border border-white/15 px-3 py-2 text-xs font-bold text-zinc-200 hover:border-amber-300/60 hover:bg-amber-300/10'

function htmlToMarkdown(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const inline = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
    if (!(node instanceof HTMLElement)) return ''
    const tag = node.tagName.toLowerCase()
    if (tag === 'script' || tag === 'style') return ''
    if (tag === 'br') return '\n'
    const text = [...node.childNodes].map(inline).join('')
    if (tag === 'strong' || tag === 'b') return text.trim() ? '**' + text.trim() + '**' : ''
    if (tag === 'i' || tag === 'em') return text.trim() ? '*' + text.trim() + '*' : ''
    if (tag === 'a') {
      const url = node.getAttribute('href') || ''
      return (/^https?:\/\//i.test(url) || /^\/(?!\/)/.test(url)) ? '[' + text.trim() + '](' + url + ')' : text
    }
    return text
  }
  const block = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return (node.textContent || '').trim()
    if (!(node instanceof HTMLElement)) return ''
    const tag = node.tagName.toLowerCase()
    if (tag === 'script' || tag === 'style') return ''
    if (/^h[1-6]$/.test(tag)) return '#'.repeat(Math.max(2, Number(tag.slice(1)))) + ' ' + inline(node).trim() + '\n\n'
    if (tag === 'p') return inline(node).trim() + '\n\n'
    if (tag === 'blockquote') return '> ' + inline(node).trim() + '\n\n'
    if (tag === 'ul' || tag === 'ol') return [...node.children].filter(item => item.tagName === 'LI').map((item,i) => (tag === 'ol' ? String(i+1)+'. ' : '- ') + inline(item).trim()).join('\n') + '\n\n'
    if (tag === 'div' || tag === 'main' || tag === 'article' || tag === 'section') return [...node.childNodes].map(block).join('').trim() + '\n\n'
    return inline(node).trim() ? inline(node).trim() + '\n\n' : ''
  }
  return [...doc.body.childNodes].map(block).join('').replace(/\n{3,}/g, '\n\n').trim()
}

export function RichArticleBody({value,onChange,insertRequest}: Props) {
  const textarea = useRef<HTMLTextAreaElement>(null)
  const [mode,setMode] = useState<'write'|'split'|'preview'>('write')
  const [notice,setNotice] = useState('')
  const lastRequest = useRef(0)
  useEffect(() => {
    if (!insertRequest || insertRequest.id === lastRequest.current) return
    lastRequest.current = insertRequest.id
    const element = textarea.current
    const offset = element?.selectionStart ?? value.length
    const insertion = insertRequest.markdown
    const prefix = offset > 0 && value[offset-1] !== '\\n' ? ' ' : ''
    onChange(value.slice(0,offset)+prefix+insertion+value.slice(offset))
    requestAnimationFrame(() => {element?.focus();element?.setSelectionRange(offset+prefix.length+insertion.length, offset+prefix.length+insertion.length)})
  }, [insertRequest, onChange, value])
  function format(before: string, after = '', line = false) {
    const el = textarea.current
    if (!el) return
    const start = el.selectionStart, end = el.selectionEnd
    if (line) {
      const first = value.lastIndexOf('\n',start-1)+1
      const lastNewline = value.indexOf('\n',end)
      const last = lastNewline === -1 ? value.length : lastNewline
      const selection = value.slice(first,last).split('\n').map(s=>before+s.replace(/^(?:#{1,6}\s+|[-*]\s+|\d+\.\s+|>\s+)/,'')).join('\n')
      onChange(value.slice(0,first)+selection+value.slice(last))
      requestAnimationFrame(()=>{el.focus();el.setSelectionRange(first,first+selection.length)})
    } else {
      const selected = value.slice(start,end) || 'text'
      onChange(value.slice(0,start)+before+selected+after+value.slice(end))
      requestAnimationFrame(()=>{el.focus();el.setSelectionRange(start+before.length,start+before.length+selected.length)})
    }
  }
  function link() {
    const url = window.prompt('Enter a link (https://... or /daily/...)')
    if (!url) return
    if (!/^https?:\/\//i.test(url) && !/^\/(?!\/)/.test(url)) {setNotice('Link must start with https://, http:// or a site-relative /path.');return}
    format('[',']('+url+')')
  }
  function paste(e:ClipboardEvent<HTMLTextAreaElement>) {
    const html=e.clipboardData.getData('text/html')
    if (!html || !/<(h[1-6]|p|strong|b|em|ul|ol|blockquote|a)(\s|>)/i.test(html)) return
    const valueToInsert = htmlToMarkdown(html)
    if (!valueToInsert || !e.clipboardData.getData('text/plain').trim()) return
    e.preventDefault()
    const el=textarea.current, from=el?.selectionStart??value.length, to=el?.selectionEnd??from
    onChange(value.slice(0,from)+valueToInsert+value.slice(to))
    setNotice('Formatted paste converted into editable headings, lists, emphasis and links. Review it before publishing.')
    requestAnimationFrame(()=>{el?.focus();el?.setSelectionRange(from+valueToInsert.length,from+valueToInsert.length)})
  }
  return <div className="mt-2 overflow-hidden rounded-xl border border-white/15 bg-[#0c0e11]">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-zinc-950 p-3">
      <div className="flex flex-wrap gap-1.5" aria-label="Article formatting">
        <button type="button" className={toolClass} onClick={()=>format('## ','',true)}>H2</button>
        <button type="button" className={toolClass} onClick={()=>format('### ','',true)}>H3</button>
        <button type="button" className={toolClass} onClick={()=>format('**','**')}>Bold</button>
        <button type="button" className={toolClass} onClick={()=>format('*','*')}>Italic</button>
        <button type="button" className={toolClass} onClick={()=>format('- ','',true)}>• List</button>
        <button type="button" className={toolClass} onClick={()=>format('1. ','',true)}>1. List</button>
        <button type="button" className={toolClass} onClick={()=>format('> ','',true)}>Quote</button>
        <button type="button" className={toolClass} onClick={link}>Link</button>
      </div>
      <div className="flex gap-1 rounded-lg border border-white/10 p-1">
        {(['write','split','preview'] as const).map(tab=><button key={tab} type="button" onClick={()=>setMode(tab)} aria-pressed={mode===tab} className={'rounded px-3 py-1.5 text-xs font-semibold capitalize '+(mode===tab?'bg-amber-300 text-black':'text-zinc-300 hover:bg-white/10')}>{tab}</button>)}
      </div>
    </div>
    {notice && <p role="status" className="border-b border-amber-300/20 bg-amber-300/5 px-4 py-2 text-xs text-amber-200">{notice}</p>}
    <div className={mode==='split'?'grid lg:grid-cols-2':''}>
      <div className={mode==='preview'?'hidden':''}>
        <label className="sr-only" htmlFor="content">Article body</label>
        <textarea ref={textarea} id="content" name="content" required spellCheck value={value} onChange={e=>onChange(e.target.value)} onPaste={paste} rows={24} className="min-h-[35rem] w-full resize-y bg-transparent p-5 font-mono text-sm leading-8 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-amber-300" placeholder="Paste your article from ChatGPT, or write here. Use H2 and H3 for headings."/>
      </div>
      {mode!=='write' && <div className="min-h-[35rem] overflow-auto border-l border-white/10 bg-zinc-950/80 p-5">
        <p className="mb-5 border-b border-white/10 pb-3 text-xs font-bold uppercase tracking-widest text-amber-300">Live formatted preview</p>
        {value.trim()?<div className="article-content"><EditorialFormattedText text={value}/></div>:<p className="text-zinc-500">Your formatted article appears here.</p>}
      </div>}
    </div>
    <p className="border-t border-white/10 px-4 py-3 text-xs leading-5 text-zinc-400"><strong className="text-amber-200">Formatted paste:</strong> Headings, bold, italics, lists and links from supported rich clipboard sources are converted to Markdown. Preview before publishing. Use magazine blocks for images, video and CTA cards after saving.</p>
  </div>
}
