import Link from 'next/link'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {Studio} from './studio'
import {getNewsletterContent} from '@/lib/newsletter-content'
export const dynamic='force-dynamic'
export default async function Page({searchParams}:{searchParams:Promise<{id?:string,result?:string}>}){
 await requireAdmin()
 const {id,result}=await searchParams
 const content=await getNewsletterContent()
 const edition=id?await createServiceRoleClient().from('evo_newsletter_editions').select('id,title,subject,status,body,design').eq('id',id).single():null
 return <section className="grid gap-6"><header><Link href="/admin/newsletter" className="text-amber-300">← Newsletter dashboard</Link><h1 className="mt-3 text-4xl font-bold">Evo Newsletter Studio</h1><p className="mt-2 text-zinc-400">Compose a branded email with reusable content blocks.</p></header>{result&&<p role="status">{result==='saved'?'Design saved.':result==='invalid'?'Invalid content or URL. Review the fields.':'Unable to save design.'}</p>}{edition?.error?<p role="alert">Edition unavailable. Verify database setup.</p>:<Studio key={edition?.data?.id??'new'} edition={edition?.data??null} content={content}/>}</section>
}
