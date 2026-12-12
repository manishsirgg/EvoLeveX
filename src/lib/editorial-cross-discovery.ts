import 'server-only'
import {createClient} from '@/lib/supabase/server'
import {splitCrossRecommendations,type CrossEntry} from './editorial-cross-ranking'

export async function getCrossEditorialDiscovery(target:'daily'|'tv',categoryId:string|null){
 const db=await createClient()
 const now=new Date().toISOString()
 const entries:CrossEntry[]=[]
 let hasError=false
 if(target==='daily'){
  const query=()=>db.from('evo_daily_articles').select('id,title,slug,featured_image_url,published_at,category_id').eq('status','published').not('published_at','is',null).lte('published_at',now)
  const recent=()=>query().order('published_at',{ascending:false}).order('id').limit(7)
  const [all,matched]=await Promise.all([recent(),categoryId?query().eq('category_id',categoryId).order('published_at',{ascending:false}).order('id').limit(7):Promise.resolve({data:[],error:null})])
  hasError=Boolean(all.error||matched.error)
  for(const result of [all,matched])if(!result.error)for(const row of result.data??[])entries.push({id:row.id,title:row.title,slug:row.slug,image:row.featured_image_url,date:row.published_at,categoryId:row.category_id})
 }else{
  const query=()=>db.from('evo_tv_videos').select('id,title,slug,thumbnail_url,youtube_video_id,published_at,created_at,category_id,duration_seconds').eq('active',true).or(`published_at.is.null,published_at.lte.${now}`)
  const dated=(q:ReturnType<typeof query>)=>q.not('published_at','is',null).order('published_at',{ascending:false}).order('id').limit(7)
  const undated=(q:ReturnType<typeof query>)=>q.is('published_at',null).order('created_at',{ascending:false}).order('id').limit(7)
  const empty=()=>Promise.resolve({data:[],error:null})
  const results=await Promise.all([dated(query()),undated(query()),categoryId?dated(query().eq('category_id',categoryId)):empty(),categoryId?undated(query().eq('category_id',categoryId)):empty()])
  hasError=results.some(result=>Boolean(result.error))
  for(const result of results)if(!result.error)for(const row of result.data??[]){
   let image=`https://i.ytimg.com/vi/${encodeURIComponent(row.youtube_video_id)}/hqdefault.jpg`
   if(row.thumbnail_url)try{const url=new URL(row.thumbnail_url);if(['https:','http:'].includes(url.protocol))image=url.toString()}catch{/* use default */}
   entries.push({id:row.id,title:row.title,slug:row.slug,image,date:row.published_at??row.created_at,categoryId:row.category_id,durationSeconds:row.duration_seconds})
  }
 }
 return {...splitCrossRecommendations(entries,categoryId),hasError}
}
