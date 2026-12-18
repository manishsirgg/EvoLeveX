'use client'
import {useRouter} from 'next/navigation'
import {useTransition} from 'react'
export function OrderStatusRefresh(){
 const router=useRouter()
 const [pending,startTransition]=useTransition()
 return <button type="button" disabled={pending} onClick={()=>startTransition(()=>router.refresh())} className="mt-3 button-secondary px-4 py-2 text-sm">{pending?'Checking…':'Refresh order status'}</button>
}
