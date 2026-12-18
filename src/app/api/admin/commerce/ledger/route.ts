import {NextRequest} from 'next/server'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {ledgerCsv} from '@/lib/commerce-ledger-csv'
export const dynamic='force-dynamic'
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
export async function GET(request:NextRequest){
 const actor=await requireAdmin()
 const from=request.nextUrl.searchParams.get('from'),until=request.nextUrl.searchParams.get('until')
 if(!from||!until||!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(until))return new Response('Invalid period',{status:400,headers})
 const {data,error}=await createServiceRoleClient().rpc('get_server_commerce_ledger',{p_actor:actor.id,p_from:from,p_until:until})
 if(error||!Array.isArray(data))return new Response('Ledger unavailable; check date range.',{status:400,headers})
 if(data.length>10000)return new Response('Use a smaller date range.',{status:413,headers})
 return new Response(ledgerCsv(data),{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="evolevex-payment-reconciliation.csv"'}})
}
