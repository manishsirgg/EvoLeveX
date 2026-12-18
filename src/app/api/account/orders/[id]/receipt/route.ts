import {NextRequest} from 'next/server'
import {createClient} from '@/lib/supabase/server'
import {getCustomerOrder,isUuid,orderReference} from '@/lib/customer-orders'
import {paymentReceiptHtml,receiptPayments} from '@/lib/customer-payment-receipt'

export const dynamic='force-dynamic'
const privateHeaders={'Cache-Control':'private, no-store, max-age=0','Vercel-CDN-Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'}
function unavailable(status:number){return new Response('Payment receipt unavailable.',{status,headers:privateHeaders})}
export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params
 if(!isUuid(id))return unavailable(404)
 const db=await createClient()
 const {data:{user},error:authError}=await db.auth.getUser()
 if(authError||!user)return unavailable(401)
 // Explicit ownership is required even for an authenticated staff account.
 const owner=await db.from('orders').select('id').eq('id',id).eq('user_id',user.id).maybeSingle()
 if(owner.error)return unavailable(503)
 if(!owner.data)return unavailable(404)
 const order=await getCustomerOrder(db,id)
 if(order.error)return unavailable(503)
 if(!order.data||!receiptPayments(order.data).length)return unavailable(404)
 const download=request.nextUrl.searchParams.get('download')==='1'
 return new Response(paymentReceiptHtml(order.data,download),{headers:{...privateHeaders,'Content-Type':'text/html; charset=utf-8','Content-Disposition':(download?'attachment':'inline')+'; filename="'+orderReference(id)+'-payment-receipt.html"','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"}})
}
