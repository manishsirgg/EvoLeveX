import 'server-only'
import { DAILY_BLOCK_TYPES, type DailyBlockType, safeHttpUrl } from '@/lib/daily-blocks'
import { splitEditorialParagraphs } from '@/lib/daily-paragraphs'
import { DAILY_IMAGE_BUCKET, DAILY_IMAGE_MAX_BYTES, featuredImageExtension, hasValidImageSignature } from '@/lib/daily-featured-image'
import { createClient } from '@/lib/supabase/server'
import { validateFaqItems, type FaqItem } from '@/lib/daily-faq'

type Db = Awaited<ReturnType<typeof createClient>>
type Staged = {
  id:string; block_type:DailyBlockType; position_after_paragraph:number; sort_order:number
  heading:string; body:string; image_url:string; image_alt:string; caption:string
  external_url:string; button_label:string; affiliate_disclosure:string
  evo_tv_video_id:string; vault_product_id:string; store_product_id:string
  variant:'standard'|'wide'; is_active:boolean; faq_mode:boolean; faq_items:FaqItem[]
}

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const safeLink=(value:string)=>!value || Boolean(safeHttpUrl(value)) || (value.startsWith('/') && !value.startsWith('//'))
const clean=(value:unknown,max=4000)=>typeof value==='string'?value.trim().slice(0,max):''

export async function validateStagedMagazine(formData:FormData,articleContent:string):Promise<{blocks:Staged[];error?:string}> {
  const raw=String(formData.get('staged_magazine_blocks')??'')
  if (!raw) return {blocks:[]}
  if (raw.length>180_000) return {blocks:[],error:'Too much magazine content. Reduce the number or length of blocks.'}
  let parsed:unknown
  try {parsed=JSON.parse(raw)} catch {return {blocks:[],error:'Magazine layout is invalid. Refresh and try again.'}}
  if (!Array.isArray(parsed) || parsed.length>30) return {blocks:[],error:'Magazine layout can contain up to 30 blocks.'}
  const maxParagraph=splitEditorialParagraphs(articleContent).length
  const blocks:Staged[]=[]
  const ids=new Set<string>()
  let totalUploadBytes=0
  for (let i=0;i<parsed.length;i++) {
    const entry=parsed[i]
    if (!entry || typeof entry!=='object') return {blocks:[],error:'Magazine block '+(i+1)+' is invalid.'}
    const b=entry as Record<string,unknown>
    const type=b.block_type
    const id=String(b.id??'')
    const pos=Number(b.position_after_paragraph)
    if (!uuid.test(id) || ids.has(id) || !DAILY_BLOCK_TYPES.includes(type as DailyBlockType) || !Number.isSafeInteger(pos) || pos<0 || pos>maxParagraph)
      return {blocks:[],error:'Check magazine block '+(i+1)+' and its paragraph position.'}
    ids.add(id)
    const block:Staged={
      id,block_type:type as DailyBlockType,position_after_paragraph:pos,sort_order:i,
      heading:clean(b.heading,300),body:clean(b.body,8000),image_url:clean(b.image_url,2000),
      image_alt:clean(b.image_alt,500),caption:clean(b.caption,1000),
      external_url:clean(b.external_url,2000),button_label:clean(b.button_label,100),
      affiliate_disclosure:clean(b.affiliate_disclosure,600),
      evo_tv_video_id:clean(b.evo_tv_video_id,60),vault_product_id:clean(b.vault_product_id,60),
      store_product_id:clean(b.store_product_id,60),
      variant:b.variant==='wide'?'wide':'standard',is_active:b.is_active!==false,
      faq_mode:b.block_type==='callout' && b.faq_mode===true, faq_items:[],
    }
    if (block.faq_mode) {
      const checked=validateFaqItems(b.faq_items)
      if(checked.error)return {blocks:[],error:'FAQ block '+(i+1)+': '+checked.error}
      block.faq_items=checked.items
    }
    if (block.block_type==='section_heading' && !block.heading) return {blocks:[],error:'Add a title to section heading '+(i+1)+'.'}
    if (block.block_type==='pull_quote' && !block.body) return {blocks:[],error:'Add quote text to block '+(i+1)+'.'}
    if (block.image_url && !safeHttpUrl(block.image_url)) return {blocks:[],error:'Image URL in block '+(i+1)+' must use HTTP or HTTPS.'}
    if (block.external_url && !safeLink(block.external_url)) return {blocks:[],error:'Link in block '+(i+1)+' must use HTTP, HTTPS or a site-relative path.'}
    if (block.block_type==='affiliate' && !safeHttpUrl(block.external_url)) return {blocks:[],error:'Affiliate block '+(i+1)+' needs a full HTTP/HTTPS destination.'}
    if (block.block_type==='cta' && !block.external_url) return {blocks:[],error:'CTA block '+(i+1)+' needs a destination.'}
    const ref=block.block_type==='evo_tv'?block.evo_tv_video_id:block.block_type==='evo_vault'?block.vault_product_id:block.block_type==='evo_store'?block.store_product_id:null
    if (ref!==null && !uuid.test(ref)) return {blocks:[],error:'Select valid EvoLeveX content for block '+(i+1)+'.'}
    if (block.block_type==='image' || block.block_type==='affiliate') {
      const file=formData.get('staged_image_'+block.id)
      if (file instanceof File && file.size) {
        totalUploadBytes+=file.size
        const extension=featuredImageExtension(file)
        if (file.size>DAILY_IMAGE_MAX_BYTES || !extension || !(await hasValidImageSignature(file,extension)))
          return {blocks:[],error:'Magazine image '+(i+1)+' must be a valid JPG, PNG or WebP of 5 MB or less.'}
      } else if (block.block_type==='image' && !block.image_url) return {blocks:[],error:'Add an image or image URL for block '+(i+1)+'.'}
    }
    blocks.push(block)
  }
  if (totalUploadBytes>20_000_000) return {blocks:[],error:'Combined magazine uploads must be below 20 MB.'}
  return {blocks}
}

/** Creates blocks for an already created *private draft*. Caller may publish only after success. */
export async function saveStagedMagazine(supabase:Db,articleId:string,blocks:Staged[],formData:FormData) {
  const inserted:string[]=[]
  const uploaded:string[]=[]
  let failure:string|null=null
  for (const block of blocks) {
    let image=block.image_url||null
    if (block.block_type==='image' || block.block_type==='affiliate') {
      const file=formData.get('staged_image_'+block.id)
      if (file instanceof File && file.size) {
        const extension=featuredImageExtension(file)
        if (!extension) {failure='Invalid image extension.';break}
        const path='articles/'+articleId+'/editorial/'+crypto.randomUUID()+'.'+extension
        const upload=await supabase.storage.from(DAILY_IMAGE_BUCKET).upload(path,file,{contentType:file.type,upsert:false})
        if (upload.error) {failure='Could not upload magazine image. The article has been kept as a private draft.';break}
        uploaded.push(path)
        image=supabase.storage.from(DAILY_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl
      }
    }
    const ref=block.block_type==='evo_tv' ? {table:'evo_tv_videos',id:block.evo_tv_video_id,field:'active'} :
      block.block_type==='evo_vault' ? {table:'evo_vault_products',id:block.vault_product_id,field:'is_active'} :
      block.block_type==='evo_store' ? {table:'evo_store_products',id:block.store_product_id,field:'is_active'} : null
    if (ref) {
      const {data,error}=await supabase.from(ref.table).select('id').eq('id',ref.id).eq(ref.field,true).maybeSingle()
      if (error||!data) {failure='Selected EvoLeveX content is no longer available. Article is saved as a private draft.';break}
    }
    const isHeading=block.block_type==='section_heading'
    const {data,error}=await supabase.from('evo_daily_article_blocks').insert({
      article_id:articleId,block_type:block.block_type,position_after_paragraph:block.position_after_paragraph,
      sort_order:block.sort_order,heading:block.heading||null,body:block.body||null,
      image_url:isHeading?null:image,image_alt:isHeading?null:block.image_alt||null,caption:isHeading?null:block.caption||null,
      evo_tv_video_id:block.block_type==='evo_tv'?block.evo_tv_video_id:null,
      vault_product_id:block.block_type==='evo_vault'?block.vault_product_id:null,
      store_product_id:block.block_type==='evo_store'?block.store_product_id:null,
      external_url:isHeading?null:block.external_url||null,button_label:isHeading?null:block.button_label||null,
      affiliate_disclosure:isHeading?null:block.affiliate_disclosure||null,
      metadata:block.faq_mode?{kind:'faq',faq_items:block.faq_items}:block.block_type==='image'?{variant:block.variant}:{},is_active:block.is_active,
    }).select('id').single()
    if (error||!data) {failure='A magazine block could not be saved. The article remains a private draft.';break}
    inserted.push(data.id)
  }
  if (failure) {
    if (inserted.length) await supabase.from('evo_daily_article_blocks').delete().eq('article_id',articleId).in('id',inserted)
    if (uploaded.length) await supabase.storage.from(DAILY_IMAGE_BUCKET).remove(uploaded)
    return failure
  }
  return null
}
