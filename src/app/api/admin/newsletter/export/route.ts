import {NextRequest,NextResponse} from 'next/server'
import {getAdminSession} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {audienceSource,csvCell} from '@/lib/newsletter-audience'
export async function GET(request:NextRequest){
 if(!(await getAdminSession()).isAdmin)return new NextResponse('Forbidden',{status:403})
 const source=audienceSource(request.nextUrl.searchParams.get('source')),status=request.nextUrl.searchParams.get('status'),db=createServiceRoleClient()
 const fields=['email','status','source','consent_version','consent_at','confirmed_at','unsubscribed_at'] as const
 const lines=[fields.join(',')]
 for(let offset=0;offset<5000;offset+=500){
 let q=db.from('evo_newsletter_subscribers').select('email,status,source,consent_version,consent_at,confirmed_at,unsubscribed_at')
 if(source)q=q.eq('source',source)
 if(status&&['confirmed','pending','unsubscribed'].includes(status))q=q.eq('status',status)
 const {data,error}=await q.order('id').range(offset,offset+499)
 if(error)return new NextResponse('Export unavailable',{status:503})
 for(const row of data??[])lines.push(fields.map(f=>csvCell(row[f])).join(','))
 if(!data||data.length<500)break
 }
 return new NextResponse(lines.join('\r\n'),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="evolevex-newsletter-subscribers.csv"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
}
