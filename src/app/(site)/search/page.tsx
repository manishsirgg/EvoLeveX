import type {Metadata} from 'next'
import Link from 'next/link'
import {normalizeSearch,searchModule,searchModules} from '@/lib/public-search-query'
import {searchPublicContent} from '@/lib/public-search'
export const metadata:Metadata={title:'Search EvoLeveX',robots:{index:false,follow:true}}
const labels={all:'All',daily:'Evo Daily',tv:'Evo TV',circle:'Evo Circle',vault:'Evo Vault',store:'Evo Store'}
export default async function SearchPage({searchParams}:{searchParams:Promise<{q?:string|string[];module?:string|string[]}>}){
 const params=await searchParams
 const q=normalizeSearch(params.q),selected=searchModule(params.module)
 const groups=q.length>=2?await searchPublicContent(q,selected):[]
 return <main className="experience-search">
 <header><p className="section-index">One ecosystem · Discover</p><h1>Search EvoLeveX</h1><p>Find articles, videos, conversations, books, courses and merchandise by title.</p></header>
 <form action="/search" method="get" className="experience-search-form"><label className="sr-only" htmlFor="global-search">Search titles</label><input id="global-search" name="q" type="search" defaultValue={q} maxLength={80} minLength={2} required placeholder="Search across EvoLeveX…"/>{selected!=='all'&&<input type="hidden" name="module" value={selected}/>}<button className="button button-primary" type="submit">Search</button></form>
 <nav className="experience-search-filters" aria-label="Filter search results">{(['all',...searchModules] as const).map(m=><Link key={m} aria-current={selected===m?'page':undefined} href={'/search?'+new URLSearchParams({q,module:m}).toString()}>{labels[m]}</Link>)}</nav>
 {q.length<2?<p className="editorial-discovery-note">Enter at least two characters to search.</p>:<div className="experience-search-results">
 {groups.map(g=><section key={g.module} className="editorial-discovery-panel"><h2>{labels[g.module]}</h2>{g.error?<p>Search temporarily unavailable for this module.</p>:g.items.length?<><ul>{g.items.map(i=><li key={i.id}><Link href={i.href}><span>{i.label}</span><strong>{i.title}</strong><span aria-hidden="true">→</span></Link></li>)}</ul>{g.more&&<p className="editorial-discovery-note">Showing the first 12 matches. Refine your search for more specific results.</p>}</>:<p className="editorial-discovery-note">No matching titles.</p>}<Link className="editorial-discovery-all" href={'/'+g.module}>Explore {labels[g.module]} →</Link></section>)}
 </div>}
 </main>
}
