import Link from 'next/link'
import {Suspense} from 'react'
import {CircleDiscovery} from './ecosystem-discovery'
import {EditorialCommerce} from './editorial-commerce'
import {ArticleImage} from '@/components/daily/article-image'

type Category={id:string;name:string;slug:string}
export type EditorialSidebarEntry={id:string;title:string;slug:string;image:string|null;date:string|null;duration?:string|null}
export function EditorialDiscoverySidebar({module,categories,latest,currentCategory,hasError=false,suggested=[],suggestedError=false}:{module:'daily'|'tv';categories:Category[];latest:EditorialSidebarEntry[];currentCategory?:string;hasError?:boolean;suggested?:EditorialSidebarEntry[];suggestedError?:boolean}){
 const base='/'+module
 const noun=module==='daily'?'articles':'videos'
 const crossBase=module==='daily'?'/tv':'/daily'
 const crossNoun=module==='daily'?'videos':'articles'
 return <aside className="editorial-discovery-sidebar" aria-label={module==='daily'?'Discover more articles':'Discover more videos'}>
  <nav className="editorial-discovery-panel" aria-label={module==='daily'?'Article categories':'Video categories'}>
   <p className="section-index">Explore</p><h2>Categories</h2>
   <ul className="editorial-category-list"><li><Link href={base}>All {noun}<span aria-hidden="true">→</span></Link></li>{categories.map(c=><li key={c.id}><Link href={base+'?category='+encodeURIComponent(c.slug)} data-current={currentCategory===c.slug?'true':undefined}>{c.name}<span aria-hidden="true">→</span></Link></li>)}</ul>
   {hasError&&!categories.length&&<p className="editorial-discovery-note">Categories temporarily unavailable.</p>}
  </nav>
  <section className="editorial-discovery-panel" aria-labelledby="editorial-latest-heading">
   <p className="section-index">Discover more</p><h2 id="editorial-latest-heading">Latest {noun}</h2>
   {latest.length?<ul className="editorial-latest-list">{latest.map(item=><li key={item.id}><Link href={base+'/'+encodeURIComponent(item.slug)}><span className="editorial-latest-image"><ArticleImage src={item.image} alt=""/>{item.duration&&<span className="editorial-latest-duration">{item.duration}</span>}</span><span className="editorial-latest-copy"><strong>{item.title}</strong>{item.date&&<time dateTime={item.date}>{new Intl.DateTimeFormat('en',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(item.date))}</time>}</span></Link></li>)}</ul>:<p className="editorial-discovery-note">{hasError?'Latest content temporarily unavailable.':'More content coming soon.'}</p>}
   <Link className="editorial-discovery-all" href={base}>View all {noun} →</Link>
  </section>
  <section className="editorial-discovery-panel" aria-labelledby="editorial-suggested-heading">
   <p className="section-index">{module==='daily'?'Evo TV':'Evo Daily'}</p><h2 id="editorial-suggested-heading">Suggested {crossNoun}</h2>
   {suggested.length?<ul className="editorial-latest-list">{suggested.map(item=><li key={item.id}><Link href={crossBase+'/'+encodeURIComponent(item.slug)}><span className="editorial-latest-image"><ArticleImage src={item.image} alt=""/>{item.duration&&<span className="editorial-latest-duration">{item.duration}</span>}</span><span className="editorial-latest-copy"><strong>{item.title}</strong>{item.date&&<time dateTime={item.date}>{new Intl.DateTimeFormat('en',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(item.date))}</time>}</span></Link></li>)}</ul>:<p className="editorial-discovery-note">{suggestedError?'Suggestions temporarily unavailable.':`Explore the ${crossNoun} library for more content.`}</p>}
   <Link className="editorial-discovery-all" href={crossBase}>View all {crossNoun} →</Link>
  </section>
  <Suspense fallback={null}><CircleDiscovery/></Suspense>
  <Suspense fallback={<p className="editorial-discovery-note">Loading Evo Vault &amp; Store…</p>}><EditorialCommerce/></Suspense>
 </aside>
}
