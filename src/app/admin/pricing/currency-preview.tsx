'use client'

import { useState, useTransition } from 'react'
import { formatMoney } from '@/lib/currency'
import { previewUsdMasterPrice } from './preview-actions'

export function CurrencyPreview({amount}:{amount:string}) {
  const [pending,startTransition]=useTransition()
  const [result,setResult]=useState<{amount:string; prices:Awaited<ReturnType<typeof previewUsdMasterPrice>>} | null>(null)
  const [error,setError]=useState('')
  const valid=/^\d{1,12}(?:\.\d{1,2})?$/.test(amount)
  return <div className="mt-3">
    <button type="button" disabled={!valid||pending} onClick={()=>startTransition(async()=>{
      setError('')
      try { setResult({amount,prices:await previewUsdMasterPrice(amount)}) }
      catch { setError('Could not load currency preview. Try again.') }
    })} className="button-secondary px-3 py-2 text-xs disabled:opacity-40">{pending?'Loading rates…':'Preview converted prices'}</button>
    {error?<p role="alert" className="mt-2 text-xs text-rose-300">{error}</p>:null}
    {result?.amount===amount&&result.prices.length>0?<div className="mt-3">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">{result.prices.map(row=><div key={row.currency} className="border border-white/10 p-2"><dt className="text-xs text-zinc-400">{row.currency}</dt><dd className="text-sm font-semibold">{row.amount===null?'Unavailable':formatMoney(row.amount,row.currency)}</dd></div>)}</dl>
      <p className="mt-2 text-xs text-zinc-500">Indicative prices from trusted cached rates. Final checkout also depends on destination and payment availability.</p>
    </div>:null}
  </div>
}
