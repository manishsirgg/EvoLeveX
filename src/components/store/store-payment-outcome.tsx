'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { formatMoney, isSupportedCurrency } from '@/lib/currency'
import type { StorePaymentOutcome } from './store-pay-button'
import { StorePurchaseSteps } from './store-purchase-steps'

export function StorePaymentResult({outcome,order}:{outcome:StorePaymentOutcome;order:{order_id:string;amount:string;currency:string}}){
 const heading=useRef<HTMLHeadingElement>(null)
 useEffect(()=>{heading.current?.focus();heading.current?.scrollIntoView({block:'start'})},[])
 const paid=outcome==='paid'
 const failed=outcome==='failed'
 const title=paid?'Order confirmed!':failed?'Payment attempt failed':outcome==='dismissed'?'Payment window closed':'Payment confirmation pending'
 const reference='EVX-'+order.order_id.replaceAll('-','').slice(0,10).toUpperCase()
 const amount=isSupportedCurrency(order.currency)?formatMoney(order.amount,order.currency):order.currency+' '+order.amount
 return <main className="evo-purchase evo-checkout-page">
  <StorePurchaseSteps current={paid?'complete':'payment'} locked/>
  <section role={paid?'status':'alert'} className={'mx-auto mt-6 max-w-2xl rounded-xl border p-6 sm:p-10 '+(paid?'border-emerald-400/50 bg-emerald-500/10':failed?'border-rose-400/50 bg-rose-500/10':'border-amber-300/50 bg-amber-300/10')}>
   <div aria-hidden="true" className={'mb-4 flex size-14 items-center justify-center rounded-full text-3xl font-bold '+(paid?'bg-emerald-400/20 text-emerald-300':failed?'bg-rose-400/20 text-rose-300':'bg-amber-300/20 text-amber-200')}>{paid?'✓':'!'}</div>
   <h1 ref={heading} tabIndex={-1} className="scroll-mt-24 text-3xl font-semibold text-white outline-none">{title}</h1>
   <p className="mt-3 text-zinc-200">{paid?'Thank you for your purchase. Your payment is verified and your order is awaiting fulfilment.':'We have not confirmed this payment. Do not pay again until your order status has been checked. If you were charged, contact support.'}</p>
   <dl className="mt-6 space-y-3 border-y border-white/10 py-4 text-sm">
    <div className="flex justify-between gap-4"><dt>Order reference</dt><dd className="font-semibold">{reference}</dd></div>
    <div className="flex justify-between gap-4"><dt>{paid?'Amount paid':'Order total'}</dt><dd className="font-semibold">{amount}</dd></div>
   </dl>
   <div className="mt-6 flex flex-wrap gap-3">
    <Link href={'/account/orders/'+order.order_id} className="button-primary px-5 py-3">{paid?'View order':'Check order status'}</Link>
    {paid?<Link href="/store" className="button-secondary px-5 py-3">Continue shopping</Link>:<Link href="/account/orders" className="button-secondary px-5 py-3">All orders</Link>}
   </div>
  </section>
 </main>
}
