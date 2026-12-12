import Link from 'next/link'
import {Suspense} from 'react'
import {ArticleImage} from '@/components/daily/article-image'
import {getActiveCircleTopics,getPublicCircleDiscussions} from '@/lib/circle'
import {getCrossEditorialDiscovery} from '@/lib/editorial-cross-discovery'
import {EditorialCommerce} from './editorial-commerce'

type Module='daily'|'tv'|'circle'|'vault'|'store'
export async function CircleDiscovery(){
 const [topics,recent]=await Promise.all([getActiveCircleTopics(),getPublicCircleDiscussions(1,undefined,4)])
 return <section className="editorial-discovery-panel ecosystem-panel">
  <p className="section-index">Evo Circle · Community</p><h2>Ideas are stronger together.</h2>
  <h3>Latest discussions</h3>
  {!recent.hasError&&recent.discussions.length>0?<ul className="ecosystem-discussions">{recent.discussions.map(d=><li key={d.id}><Link href={'/circle/discussion/'+encodeURIComponent(d.slug)}><strong>{d.title}</strong><span>{d.topic?.name??'Evo Circle'} · {d.authorName}</span></Link></li>)}</ul>:<p className="editorial-discovery-note">{recent.hasError?'Discussions temporarily unavailable.':'Be part of the next conversation.'}</p>}
  <h3>Explore topics</h3>
  {!topics.hasError&&topics.topics.length>0?<nav aria-label="Community topics" className="ecosystem-topics">{topics.topics.slice(0,8).map(t=><Link key={t.id} href={'/circle/topic/'+encodeURIComponent(t.slug)}>{t.name}</Link>)}</nav>:<p className="editorial-discovery-note">{topics.hasError?'Topics temporarily unavailable.':'More topics coming soon.'}</p>}
  <Link href="/circle" className="editorial-discovery-all">Join the conversation →</Link>
 </section>
}
async function EditorialDiscovery({target}:{target:'daily'|'tv'}){
 const result=await getCrossEditorialDiscovery(target,null)
 const items=result.suggested.slice(0,3)
 return <section className="editorial-discovery-panel ecosystem-panel">
  <p className="section-index">{target==='daily'?'Evo Daily · Articles':'Evo TV · Videos'}</p>
  <h2>{target==='daily'?'Read. Reflect. Apply.':'Ideas worth watching.'}</h2>
  {items.length>0?<ul className="editorial-latest-list">{items.map(item=><li key={item.id}><Link href={'/'+target+'/'+encodeURIComponent(item.slug)}><span className="editorial-latest-image"><ArticleImage src={item.image} alt=""/></span><span className="editorial-latest-copy"><strong>{item.title}</strong></span></Link></li>)}</ul>:<p className="editorial-discovery-note">{result.hasError?'Content temporarily unavailable.':'New content is being prepared.'}</p>}
  <Link href={'/'+target} className="editorial-discovery-all">{target==='daily'?'Explore articles':'Explore videos'} →</Link>
 </section>
}
export function EcosystemDiscovery({current}:{current:Module}){
 return <section className="ecosystem-discovery" aria-label="Discover the EvoLeveX ecosystem">
  <header><p className="section-index">One ecosystem · Five ways to evolve</p><h2>Your evolution continues here.</h2><p>Read, watch, connect and put your knowledge into practice.</p></header>
  <div className="ecosystem-discovery-grid">
   {current!=='daily'&&<Suspense fallback={null}><EditorialDiscovery target="daily"/></Suspense>}
   {current!=='tv'&&<Suspense fallback={null}><EditorialDiscovery target="tv"/></Suspense>}
   {current!=='circle'&&<Suspense fallback={null}><CircleDiscovery/></Suspense>}
   <Suspense fallback={null}><EditorialCommerce exclude={current==='vault'||current==='store'?current:undefined} integrated/></Suspense>
  </div>
 </section>
}
