'use server'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {parseDesign,plainText} from '@/lib/newsletter-design'
import {redirect} from 'next/navigation'
export async function saveDesign(form:FormData){
 await requireAdmin()
 const id=String(form.get('id')??''),title=String(form.get('title')??'').trim(),subject=String(form.get('subject')??'').trim(),status=String(form.get('status')??'draft'),raw=String(form.get('design')??'')
 let design=null
 try{if(raw.length<=450000)design=parseDesign(JSON.parse(raw))}catch{}
 if(!design||!title||title.length>180||!subject||subject.length>180||!['draft','ready','archived'].includes(status)||(id&&!/^[0-9a-f-]{36}$/i.test(id)))redirect('/admin/newsletter/editor?result=invalid'+(id?'&id='+encodeURIComponent(id):''))
 const body=plainText(design)
 if(body.length>50000||(status==='ready'&&!body.trim()))redirect('/admin/newsletter/editor?result=invalid'+(id?'&id='+encodeURIComponent(id):''))
 const db=createServiceRoleClient(),values={title,subject,status,body,design,updated_at:new Date().toISOString()}
 const result=id?await db.from('evo_newsletter_editions').update(values).eq('id',id).select('id').single():await db.from('evo_newsletter_editions').insert(values).select('id').single()
 if(result.error||!result.data)redirect('/admin/newsletter/editor?result=error'+(id?'&id='+encodeURIComponent(id):''))
 redirect('/admin/newsletter/editor?result=saved&id='+result.data.id)
}
