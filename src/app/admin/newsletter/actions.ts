'use server'
import { requireAdmin } from '@/lib/admin-auth'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { redirect } from 'next/navigation'
export async function saveEdition(form:FormData){
 await requireAdmin()
 const title=String(form.get('title')??'').trim(),subject=String(form.get('subject')??'').trim(),body=String(form.get('body')??''),id=String(form.get('id')??''),status=String(form.get('status')??'draft')
 if(!title||title.length>180||!subject||subject.length>180||body.length>50000||!['draft','ready','archived'].includes(status)||(status==='ready'&&!body.trim())||(id&&!/^[0-9a-f-]{36}$/i.test(id)))redirect('/admin/newsletter?result=invalid')
 const db=createServiceRoleClient()
 const values={title,subject,body,status,updated_at:new Date().toISOString()}
 const result=id?await db.from('evo_newsletter_editions').update(values).eq('id',id).select('id').single():await db.from('evo_newsletter_editions').insert(values).select('id').single()
 if(result.error)redirect('/admin/newsletter?result=error')
 redirect('/admin/newsletter?result=saved')
}
