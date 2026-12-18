'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { formatMoney } from '@/lib/currency'
import type { StoreAdminVariantPrice } from '@/lib/admin-store'
import { CurrencyPreview } from '@/app/admin/pricing/currency-preview'
import { createStoreVariantPriceAction, updateStoreVariantPriceAction, type StoreVariantPriceActionState } from './actions'

type PriceManagerProps = { productId: string; variantId: string; prices: StoreAdminVariantPrice[]; archived: boolean }

export function ProductVariantPriceManager(props: PriceManagerProps) {
  const saved = props.prices.find(price => price.currency === 'USD')
  // Refreshes after individual or bulk saves must discard stale input and preview state.
  const editorKey = JSON.stringify([props.variantId, saved?.id, saved?.amount, saved?.is_active])
  return <MasterPriceEditor key={editorKey} {...props} />
}

function MasterPriceEditor({ productId, variantId, prices, archived }: PriceManagerProps) {
  const router = useRouter()
  const master = prices.find(price=>price.currency==='USD')
  const legacy = prices.filter(price=>price.currency!=='USD'&&price.is_active)
  const [amount,setAmount]=useState(master?.amount??'')
  const [message,setMessage]=useState<StoreVariantPriceActionState>({})
  const [pending,startTransition]=useTransition()
  const valid=/^(?:0|[1-9][0-9]{0,11})(?:\.\d{1,2})?$/.test(amount)&&Number(amount)>0
  return <section className="mt-5 border-t border-white/10 pt-4">
    <h4 className="font-semibold">Master selling price (USD)</h4>
    <p className="mt-1 text-xs text-zinc-400">Save one USD price per variant. Other currencies are calculated automatically.</p>
    {archived?<p className="mt-3 text-xs text-amber-200">Archived product prices are read-only.</p>:null}
    {master?<p className="mt-3 text-sm text-zinc-300">Saved price: <strong>{formatMoney(master.amount,'USD')}</strong>{!master.is_active?' — awaiting review and save':''}</p>:null}
    {!master?.is_active&&legacy.length>0?<p role="status" className="mt-2 text-sm text-amber-200">Legacy pricing remains available until a reviewed USD master price is saved.</p>:null}
    <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={event=>{
      event.preventDefault()
      if(!valid||archived)return
      startTransition(async()=>{
        setMessage({})
        const result=master?await updateStoreVariantPriceAction(productId,variantId,master.id,amount):await createStoreVariantPriceAction(productId,variantId,'USD',amount)
        setMessage(result)
        if(result.success)router.refresh()
      })
    }}>
      <label className="flex-1 text-xs font-bold text-zinc-400">USD amount<input name="amount" value={amount} onChange={event=>{setAmount(event.target.value);setMessage({})}} disabled={archived||pending} required inputMode="decimal" placeholder="0.00" className="mt-1 w-full border border-white/15 bg-black/30 px-3 py-2 text-sm text-white"/></label>
      {!archived?<button type="submit" disabled={!valid||pending} className="button-primary px-4 py-2 text-sm disabled:opacity-40">{pending?'Saving…':'Save master price'}</button>:null}
    </form>
    {message.error?<p role="alert" className="mt-2 text-sm text-rose-200">{message.error}</p>:null}
    {message.success?<p role="status" className="mt-2 text-sm text-emerald-300">{message.success}</p>:null}
    <CurrencyPreview amount={amount}/>
  </section>
}
