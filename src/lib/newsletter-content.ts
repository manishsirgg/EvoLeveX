import 'server-only'
import {getDailyLandingData} from '@/lib/daily'
import {getTvLandingData} from '@/lib/tv'
import {getPublicCircleDiscussions} from '@/lib/circle'
import {getPublicVaultCatalog} from '@/lib/vault'
import {getPublicStoreCatalog} from '@/lib/storefront'
import {safeUrl,type Kind} from '@/lib/newsletter-design'
export type NewsletterContent={id:string,kind:Kind,title:string,url:string,image:string}
const base='https://www.evolevex.com'
function image(value:string|null|undefined){
 if(!value)return ''
 // Never persist expiring signed storage links in newsletters.
 try{const u=new URL(value,base);if(u.pathname.includes('/object/sign/')||u.searchParams.has('token'))return '';return safeUrl(u.href)}catch{return ''}
}
export async function getNewsletterContent(){
 const results=await Promise.allSettled([getDailyLandingData(undefined,1,60),getTvLandingData(undefined,1,60),getPublicCircleDiscussions(1,undefined,60),getPublicVaultCatalog(60),getPublicStoreCatalog('INR',undefined,60)] as const)
 const [daily,tv,circle,vault,store]=results
 const items:NewsletterContent[]=[]
 const add=(kind:Kind,id:string,title:string,path:string,slug:string,img?:string|null)=>items.push({kind,id,title,url:base+path+encodeURIComponent(slug),image:image(img)})
 if(daily.status==='fulfilled')for(const x of daily.value.articles)add('article',x.id,x.title,'/daily/',x.slug,x.featured_image_url)
 if(tv.status==='fulfilled')for(const x of tv.value.videos)add('video',x.id,x.title,'/tv/',x.slug,x.thumbnailUrl)
 if(circle.status==='fulfilled')for(const x of circle.value.discussions)add('discussion',x.id,x.title,'/circle/discussion/',x.slug)
 if(vault.status==='fulfilled')for(const x of vault.value.products)add('vault',x.id,x.name,'/vault/',x.slug,x.coverImageUrl)
 if(store.status==='fulfilled')for(const x of store.value.products)add('product',x.id,x.name,'/store/',x.slug)
 return {items,unavailable:results.flatMap((x,i)=>x.status==='rejected'||x.value.hasError?[['Evo Daily','Evo TV','Evo Circle','Evo Vault','Evo Store'][i]]:[])}
}
