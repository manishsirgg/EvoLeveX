'use server'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {getNewsletterContent} from '@/lib/newsletter-content'
import {recommend} from '@/lib/newsletter-editorial'
import {newsletterPreset} from '@/lib/newsletter-presets'
import {plainText,type Block} from '@/lib/newsletter-design'
import {createHash} from 'node:crypto'
import {redirect} from 'next/navigation'
export async function createWeeklyDraft(){
 await requireAdmin()
 const ist=new Date(Date.now()+330*60000)
 ist.setUTCDate(ist.getUTCDate()-((ist.getUTCDay()+6)%7))
 const week=ist.toISOString().slice(0,10)
 const hex=createHash('sha256').update('evo-newsletter-week:'+week).digest('hex').slice(0,32)
 const id=hex.slice(0,8)+'-'+hex.slice(8,12)+'-4'+hex.slice(13,16)+'-8'+hex.slice(17,20)+'-'+hex.slice(20)
 const db=createServiceRoleClient()
 const existing=await db.from('evo_newsletter_editions').select('id').eq('id',id).maybeSingle()
 if(existing.error)redirect('/admin/newsletter/automation?result=error')
 if(existing.data)redirect('/admin/newsletter/editor?id='+id)
 const content=await getNewsletterContent(),design=newsletterPreset('The Evolution Brief')
 const cards:Block[]=recommend(content.items,'').map(x=>({id:crypto.randomUUID(),kind:x.kind,text:x.title,url:x.url,image:x.image,align:'left'}))
 design.blocks=[...design.blocks.filter(b=>b.kind!=='article'),...cards]
 const title='The Evolution Brief — Week of '+week
 const {error}=await db.from('evo_newsletter_editions').insert({id,title,subject:'Your weekly Evolution Brief',body:plainText(design),design,status:'draft'})
 if(error&&error.code!=='23505')redirect('/admin/newsletter/automation?result=error')
 redirect('/admin/newsletter/editor?id='+id)
}
