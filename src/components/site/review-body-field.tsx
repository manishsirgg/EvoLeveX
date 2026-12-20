'use client'
import { useState } from 'react'
export function ReviewBodyField() {
  const [value,setValue]=useState('')
  const words=value.trim() ? value.trim().split(/\s+/).length : 0
  function update(next:string) {
    const tokens=next.trim().split(/\s+/).filter(Boolean)
    setValue(tokens.length>100 ? tokens.slice(0,100).join(' ') : next)
  }
  return <div className="grid gap-2">
    <textarea required minLength={10} maxLength={1000} rows={4} name="body" value={value} onChange={e=>update(e.target.value)}
      className="border border-white/15 bg-[#0b0d11] px-3 py-3 text-white" placeholder="Share useful, honest feedback (max 100 words)" />
    <p className="text-xs text-zinc-500" aria-live="polite">{words}/100 words</p>
  </div>
}
