import 'server-only'
import {createClient} from '@/lib/supabase/server'
import {literalSearchPattern,searchModules,type SearchModule} from './public-search-query'
export type SearchItem={id:string;title:string;href:string;label:string}
type SearchGroup={module:SearchModule;items:SearchItem[];error:boolean;more:boolean}
const limit=12
export async function searchPublicContent(query:string,selected:SearchModule|'all'):Promise<SearchGroup[]>{
 const db=await createClient()
 const pattern=literalSearchPattern(query)
 const now=new Date().toISOString()
 const groups=selected==='all'?searchModules:[selected]
 return Promise.all(groups.map(async(module):Promise<SearchGroup>=>{
  try{
   let items:SearchItem[]=[]
   if(module==='daily'){
    const r=await db.from('evo_daily_articles').select('id,title,slug').eq('status','published').not('published_at','is',null).lte('published_at',now).ilike('title',pattern).order('published_at',{ascending:false}).order('id').limit(limit+1)
    if(r.error)throw r.error
    items=(r.data??[]).map(x=>({id:x.id,title:x.title,href:'/daily/'+encodeURIComponent(x.slug),label:'Article'}))
   }else if(module==='tv'){
    const r=await db.from('evo_tv_videos').select('id,title,slug').eq('active',true).or(`published_at.is.null,published_at.lte.${now}`).ilike('title',pattern).order('published_at',{ascending:false,nullsFirst:false}).order('id').limit(limit+1)
    if(r.error)throw r.error
    items=(r.data??[]).map(x=>({id:x.id,title:x.title,href:'/tv/'+encodeURIComponent(x.slug),label:'Video'}))
   }else if(module==='circle'){
    const [d,t]=await Promise.all([db.from('evo_circle_discussions').select('id,title,slug').eq('status','published').ilike('title',pattern).order('created_at',{ascending:false}).order('id').limit(limit+1),db.from('evo_circle_topics').select('id,name,slug').eq('is_active',true).ilike('name',pattern).order('name').order('id').limit(limit+1)])
    if(d.error||t.error)throw Error('Circle search unavailable')
    items=[...(t.data??[]).map(x=>({id:'topic-'+x.id,title:x.name,href:'/circle/topic/'+encodeURIComponent(x.slug),label:'Topic'})),...(d.data??[]).map(x=>({id:x.id,title:x.title,href:'/circle/discussion/'+encodeURIComponent(x.slug),label:'Discussion'}))]
   }else if(module==='vault'){
    const [r,c]=await Promise.all([db.from('evo_vault_products').select('id,name,slug,kind,category_id').eq('is_active',true).in('kind',['book','course']).ilike('name',pattern).order('name').order('id').limit(limit+1),db.from('evo_vault_categories').select('id').eq('is_active',true)])
    if(r.error||c.error)throw Error('Vault search unavailable')
    const ids=new Set((c.data??[]).map(x=>x.id))
    items=(r.data??[]).filter(x=>ids.has(x.category_id)).map(x=>({id:x.id,title:x.name,href:x.kind==='book'?'/vault/'+encodeURIComponent(x.slug):'/vault',label:x.kind==='book'?'Book':'Course'}))
   }else{
    const [r,c]=await Promise.all([db.from('evo_store_products').select('id,name,slug,category_id').eq('publication_status','published').eq('is_active',true).eq('product_mode','physical').ilike('name',pattern).order('name').order('id').limit(limit+1),db.from('evo_store_categories').select('id,parent_id').eq('is_active',true)])
    if(r.error||c.error)throw Error('Store search unavailable')
    const categories=new Map((c.data??[]).map(x=>[x.id,x]))
    items=(r.data??[]).filter(x=>{const cat=categories.get(x.category_id);return !!cat&&(cat.parent_id===null||categories.has(cat.parent_id))}).map(x=>({id:x.id,title:x.name,href:'/store/'+encodeURIComponent(x.slug),label:'Merchandise'}))
   }
   return {module,items:items.slice(0,limit),more:items.length>limit,error:false}
  }catch{return {module,items:[],more:false,error:true}}
 }))
}
