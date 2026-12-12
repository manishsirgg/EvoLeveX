import Link from 'next/link'
import {ArticleImage} from '@/components/daily/article-image'

type Category={id:string;name:string;slug:string}
type Entry={id:string;title:string;slug:string;image:string|null;date:string|null;duration?:string|null}
export function EditorialDiscoverySidebar({module,categories,latest,currentCategory,hasError=false}:{module:'daily'|'tv';categories:Category[];latest:Entry[];currentCategory?:string;hasError?:boolean}){
 const base='/'+module
 const noun=module==='daily'?'articles':'videos'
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
 </aside>
}
