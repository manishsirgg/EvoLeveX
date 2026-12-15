'use server'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {parseDesign} from '@/lib/newsletter-design'
import {revalidatePath} from 'next/cache'
export async function saveTemplate(name:string,raw:string){
 await requireAdmin()
 if(typeof name!=='string'||!name.trim()||name.trim().length>100||typeof raw!=='string'||raw.length>450000)return {ok:false,message:'Invalid template'}
 let design
 try{design=parseDesign(JSON.parse(raw))}catch{return {ok:false,message:'Invalid design'}}
 if(!design)return {ok:false,message:'Invalid design'}
 const {error}=await createServiceRoleClient().from('evo_newsletter_templates').insert({name:name.trim(),design})
 if(error)return {ok:false,message:'Could not save template'}
 revalidatePath('/admin/newsletter/editor')
 return {ok:true,message:'Template saved. Reopen the editor to see it in the library.'}
}
