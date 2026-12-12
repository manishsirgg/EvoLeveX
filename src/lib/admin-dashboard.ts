import 'server-only'
import {createClient} from '@/lib/supabase/server'

type CountResult={count:number|null;error:unknown}
function count(result:CountResult){return result.error?null:result.count}

export async function getAdminDashboardCounts(){
 const db=await createClient()
 const now=new Date().toISOString()
 const [articles,publishedArticles,draftArticles,videos,publicVideos,scheduledVideos,discussions,reports,vault,activeVault,store,draftStore,publishedStore,storeOrders,paidStore,pendingStore,failedEvents,pendingEvents]=await Promise.all([
  db.from('evo_daily_articles').select('id',{count:'exact',head:true}),
  db.from('evo_daily_articles').select('id',{count:'exact',head:true}).eq('status','published').or(`published_at.is.null,published_at.lte.${now}`),
  db.from('evo_daily_articles').select('id',{count:'exact',head:true}).eq('status','draft'),
  db.from('evo_tv_videos').select('id',{count:'exact',head:true}),
  db.from('evo_tv_videos').select('id',{count:'exact',head:true}).eq('active',true).or(`published_at.is.null,published_at.lte.${now}`),
  db.from('evo_tv_videos').select('id',{count:'exact',head:true}).eq('active',true).gt('published_at',now),
  db.from('evo_circle_discussions').select('id',{count:'exact',head:true}),
  db.from('content_reports').select('id',{count:'exact',head:true}).eq('status','pending'),
  db.from('evo_vault_products').select('id',{count:'exact',head:true}),
  db.from('evo_vault_products').select('id',{count:'exact',head:true}).eq('is_active',true),
  db.from('evo_store_products').select('id',{count:'exact',head:true}),
  db.from('evo_store_products').select('id',{count:'exact',head:true}).eq('publication_status','draft'),
  db.from('evo_store_products').select('id',{count:'exact',head:true}).eq('publication_status','published'),
  db.from('orders').select('id,order_items!inner(source)',{count:'exact',head:true}).eq('order_items.source','store'),
  db.from('orders').select('id,order_items!inner(source)',{count:'exact',head:true}).eq('order_items.source','store').eq('payment_status','paid'),
  db.from('orders').select('id,order_items!inner(source)',{count:'exact',head:true}).eq('order_items.source','store').eq('status','pending').eq('payment_status','pending'),
  db.from('payment_webhook_events').select('id',{count:'exact',head:true}).eq('provider','razorpay').eq('processing_status','failed'),
  db.from('payment_webhook_events').select('id',{count:'exact',head:true}).eq('provider','razorpay').in('processing_status',['received','processing']),
 ])
 return {articles:count(articles),publishedArticles:count(publishedArticles),draftArticles:count(draftArticles),videos:count(videos),publicVideos:count(publicVideos),scheduledVideos:count(scheduledVideos),discussions:count(discussions),reports:count(reports),vault:count(vault),activeVault:count(activeVault),store:count(store),draftStore:count(draftStore),publishedStore:count(publishedStore),storeOrders:count(storeOrders),paidStore:count(paidStore),pendingStore:count(pendingStore),failedEvents:count(failedEvents),pendingEvents:count(pendingEvents)}
}
