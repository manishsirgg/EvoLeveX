import {NextRequest,NextResponse} from 'next/server'
import {getAdminSession} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import sharp from 'sharp'
export const runtime='nodejs'
const prefix='newsletter/'
const bucket='evo-public'
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}})
export async function GET(){
 if(!(await getAdminSession()).isAdmin)return json({error:'Forbidden'},403)
 const storage=createServiceRoleClient().storage.from(bucket)
 const {data,error}=await storage.list('newsletter',{limit:100,sortBy:{column:'created_at',order:'desc'}})
 if(error)return json({error:'Media library unavailable'},503)
 return json({images:(data??[]).filter(x=>/^[0-9a-f-]{36}\.jpg$/.test(x.name)).map(x=>({name:x.name,url:storage.getPublicUrl(prefix+x.name).data.publicUrl}))})
}
export async function POST(request:NextRequest){
 if(!(await getAdminSession()).isAdmin)return json({error:'Forbidden'},403)
 if(request.headers.get('origin')!==request.nextUrl.origin)return json({error:'Invalid origin'},403)
 try{
 const length=Number(request.headers.get('content-length')??0)
 if(length>4500000)return json({error:'Image too large'},413)
 const form=await request.formData(),file=form.get('image')
 if(!(file instanceof File)||file.size>4000000||!['image/jpeg','image/png','image/webp'].includes(file.type))return json({error:'Use JPEG, PNG or WebP, maximum 4 MB'},400)
 const input=Buffer.from(await file.arrayBuffer())
 const decoder=sharp(input,{limitInputPixels:24000000})
 const meta=await decoder.metadata()
 if(!meta.format||!['jpeg','png','webp'].includes(meta.format))return json({error:'Invalid image'},400)
 const output=await decoder.rotate().resize({width:1200,height:1600,fit:'inside',withoutEnlargement:true}).flatten({background:'#ffffff'}).jpeg({quality:85}).toBuffer()
 const storage=createServiceRoleClient().storage.from(bucket),path=prefix+crypto.randomUUID()+'.jpg'
 const {error}=await storage.upload(path,output,{contentType:'image/jpeg',cacheControl:'31536000',upsert:false})
 if(error)return json({error:'Upload failed'},503)
 return json({url:storage.getPublicUrl(path).data.publicUrl})
 }catch{return json({error:'Image could not be processed'},400)}
}
