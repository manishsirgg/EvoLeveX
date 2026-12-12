import Link from 'next/link'
import {getPublicVaultCatalog} from '@/lib/vault'
import {getPublicStoreCatalog} from '@/lib/storefront'
import {getCurrencyPreference} from '@/lib/currency-preference'
import {formatMoney} from '@/lib/currency'
import {resolveStorefrontPrice} from '@/lib/fx/storefront-price'
import {HomeIcon} from '@/components/site/home-icon'

export async function EditorialCommerce({exclude,integrated=false}:{exclude?:'vault'|'store';integrated?:boolean}={}){
 const currency=await getCurrencyPreference()
 const [vault,store]=await Promise.all([exclude==='vault'?Promise.resolve({products:[],hasError:false}):getPublicVaultCatalog(),exclude==='store'?Promise.resolve({products:[],hasError:false}):getPublicStoreCatalog(currency,undefined,3)])
 const books=vault.products.filter(p=>p.category&&p.kind==='book')
 const courses=vault.products.filter(p=>p.category&&p.kind==='course')
 const selected=[...books.sort((a,b)=>Number(b.isFeatured)-Number(a.isFeatured)).slice(0,courses.length?2:3),...courses.slice(0,books.length?1:3)]
 const resources=await Promise.all(selected.map(async p=>{
  try{const price=await resolveStorefrontPrice({baseAmount:p.price,baseCurrency:p.currency,selectedCurrency:currency});return {...p,label:formatMoney(price.amount,price.currency)}}catch{return {...p,label:null}}
 }))
 return <div className={integrated?"editorial-commerce ecosystem-commerce":"editorial-commerce"} aria-label="Explore EvoLeveX resources and merchandise">
  {exclude!=='vault'&&<section className="editorial-discovery-panel editorial-commerce-panel">
   <p className="section-index">Evo Vault · Books &amp; courses</p><h2>Go beyond inspiration.</h2><p className="editorial-discovery-note">Build knowledge you can put to work.</p>
   {resources.length>0&&<div className="editorial-commerce-list">{resources.map(p=><Link className="editorial-commerce-item" key={p.id} href={p.kind==='book'?'/vault/'+encodeURIComponent(p.slug):'/vault'}><span className="editorial-commerce-image">
    {p.coverImageUrl? /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.coverImageUrl} alt="" loading="lazy"/>:<HomeIcon name="vault"/>}
   </span><span><span className="section-index">{p.kind==='course'?'Course':'Book'}</span><strong>{p.name}</strong>{p.label&&<span className="editorial-commerce-price">{p.label}</span>}<span className="editorial-commerce-action">Explore {p.kind} →</span></span></Link>)}</div>}
   {!resources.length&&<p className="editorial-discovery-note">{vault.hasError?'Resources temporarily unavailable.':'Our collection of books and courses is growing.'}</p>}
   <Link className="editorial-discovery-all" href="/vault">Discover Evo Vault →</Link>
  </section>}
  {exclude!=='store'&&<section className="editorial-discovery-panel editorial-commerce-panel">
   <p className="section-index">Evo Store · Merchandise</p><h2>Wear your standards.</h2><p className="editorial-discovery-note">Purposeful apparel and everyday essentials.</p>
   {store.products.length>0&&<div className="editorial-commerce-list">{store.products.map(p=><Link className="editorial-commerce-item" key={p.id} href={'/store/'+encodeURIComponent(p.slug)}><span className="editorial-commerce-image">
    {p.image? /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.image.url} alt="" loading="lazy"/>:<HomeIcon name="store"/>}
   </span><span><strong>{p.name}</strong><span className="editorial-commerce-price">{p.priceLabel}</span><span className="editorial-discovery-note">{p.statusLabel}</span><span className="editorial-commerce-action">View product →</span></span></Link>)}</div>}
   {!store.products.length&&<p className="editorial-discovery-note">{store.hasError?'Collection temporarily unavailable.':'Our merchandise collection is being prepared.'}</p>}
   <Link className="editorial-discovery-all" href="/store">Explore Evo Store →</Link>
  </section>}
 </div>
}
