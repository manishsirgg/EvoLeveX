import Link from 'next/link'
import {ArticleImage} from '@/components/daily/article-image'
import {formatDuration} from '@/components/tv/video-card'
import type {CrossEntry} from '@/lib/editorial-cross-ranking'

export function EditorialCrossSection({target,entries,categorySlug,hasError}:{target:'daily'|'tv';entries:CrossEntry[];categorySlug?:string;hasError:boolean}){
 const videos=target==='tv'
 const noun=videos?'videos':'articles'
 const base='/'+target
 const browse=categorySlug?base+'?category='+encodeURIComponent(categorySlug):base
 return <section className="editorial-cross-section" aria-labelledby="editorial-cross-heading">
  <p className="section-index">{videos?'Watch & evolve':'Read & evolve'}</p>
  <div className="editorial-cross-heading"><h2 id="editorial-cross-heading">Related {noun}</h2><Link href={browse}>Explore {noun} →</Link></div>
  {entries.length?<div className="editorial-cross-grid">{entries.map(item=>{
   const duration=videos?formatDuration(item.durationSeconds??null):null
   return <Link key={item.id} href={base+'/'+encodeURIComponent(item.slug)} className="editorial-cross-card"><span className="editorial-latest-image"><ArticleImage src={item.image} alt=""/>{duration&&<span className="editorial-latest-duration">{duration}</span>}</span><span className="editorial-cross-copy"><span className="section-index">{videos?'Evo TV':'Evo Daily'}</span><strong>{item.title}</strong>{item.date&&<time dateTime={item.date}>{new Intl.DateTimeFormat('en',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(item.date))}</time>}</span></Link>
  })}</div>:<p className="editorial-discovery-note">{hasError?'Related content temporarily unavailable.':`No related ${noun} in this category yet. Explore the full library.`}</p>}
 </section>
}
