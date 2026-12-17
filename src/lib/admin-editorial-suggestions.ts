import 'server-only'
import { createClient } from '@/lib/supabase/server'
export type EditorialSuggestion = {id:string; title:string; href:string; kind:'Daily'|'TV'|'Vault'|'Store'|'Circle'}
export async function getEditorialSuggestions(): Promise<EditorialSuggestion[]> {
 const db=await createClient()
 const now=new Date().toISOString()
 const [daily,tv,vault,store]=await Promise.all([
  db.from('evo_daily_articles').select('id,title,slug').eq('status','published').not('published_at','is',null).lte('published_at',now).order('published_at',{ascending:false}).limit(40),
  db.from('evo_tv_videos').select('id,title,slug').eq('active',true).order('published_at',{ascending:false}).limit(30),
  db.from('evo_vault_products').select('id,name,slug').eq('is_active',true).order('name').limit(20),
  db.from('evo_store_products').select('id,name,slug').eq('is_active',true).order('name').limit(20)
 ])
 for (const [type,result] of [['Daily',daily],['TV',tv],['Vault',vault],['Store',store]] as const)
  if(result.error)console.error('Editorial suggestions unavailable',type,result.error.code)
 const items:EditorialSuggestion[]=[]
 for(const row of daily.data??[])if(row.slug)items.push({id:row.id,title:row.title,href:'/daily/'+encodeURIComponent(row.slug),kind:'Daily'})
 for(const row of tv.data??[])if(row.slug)items.push({id:row.id,title:row.title,href:'/tv/'+encodeURIComponent(row.slug),kind:'TV'})
 for(const row of vault.data??[])if(row.slug)items.push({id:row.id,title:row.name,href:'/vault/'+encodeURIComponent(row.slug),kind:'Vault'})
 for(const row of store.data??[])if(row.slug)items.push({id:row.id,title:row.name,href:'/store/'+encodeURIComponent(row.slug),kind:'Store'})
 items.push({id:'circle',title:'Join the Evo Circle community',href:'/circle',kind:'Circle'})
 return items
}
