import Link from 'next/link'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {shippingCountries,shippingCountryName} from '@/lib/shipping-countries'
import {SUPPORTED_CURRENCIES} from '@/lib/currency'
import {saveStoreMarket,pauseStoreMarket} from './actions'

type Market={country_code:string;currency:string;enabled:boolean;shipping_enabled:boolean;charges_ready:boolean;reviewed:boolean;review_reference:string}
type Variant={id:string;name:string;sku:string}
type Rule={country_code:string;variant_id:string;enabled:boolean;inclusive_rate_percent:number}
type Settings={markets:Market[];variants:Variant[];rules:Rule[]}
const input='mt-1 block w-full rounded-md border border-white/20 bg-zinc-950 p-3 text-white'
const messages:Record<string,string>={saved:'Approved market and variant saved.',paused:'Market paused for new purchases.',invalid:'Review the required fields and confirmation.',conflict:'Existing tax or shipping rules differ. No changes made; review the existing policy before replacing it.',failed:'Unable to save the market. No activation was confirmed.'}
export default async function StoreMarketsPage({searchParams}:{searchParams:Promise<{outcome?:string}>}){
 const user=await requireAdmin()
 const {outcome}=await searchParams
 let settings:Settings|null=null
 try {
  const {data,error}=await createServiceRoleClient().rpc('get_server_store_markets',{p_actor:user.id})
  if(!error&&data&&Array.isArray(data.markets)&&Array.isArray(data.variants)&&Array.isArray(data.rules))settings=data as Settings
 }catch{}
 return <section className="space-y-6">
  <Link href="/admin/store" className="text-sm text-amber-300">← Evo Store</Link>
  <h1 className="text-3xl font-semibold">International markets</h1>
  <p className="text-zinc-400">Enable merchant-fulfilled products only in reviewed destinations and transaction currencies. Printful products are excluded.</p>
  {outcome&&Object.hasOwn(messages,outcome)&&<p role={['saved','paused'].includes(outcome)?'status':'alert'} className={['saved','paused'].includes(outcome)?'text-emerald-300':'text-rose-300'}>{messages[outcome]}</p>}
  {!settings?<p role="alert">Market setup unavailable. Apply the database migration and retry.</p>:<>
   <section className="space-y-3 rounded-xl border border-white/10 p-5"><h2 className="text-xl font-semibold">Configured markets</h2>
    {!settings.markets.length&&<p>No markets configured.</p>}
    {settings.markets.map(m=><div key={m.country_code+m.currency} className="space-y-2 border-b border-white/10 pb-4">
     <h3 className="font-semibold">{shippingCountryName(m.country_code)} · {m.currency}</h3>
     <p className="text-sm text-zinc-300">{m.enabled&&m.shipping_enabled&&m.charges_ready&&m.reviewed?'Approved policy':'Paused or incomplete'} · {settings.rules.filter(r=>r.country_code===m.country_code&&r.enabled&&settings.variants.some(v=>v.id===r.variant_id)).length} eligible published variants</p>
     <p className="text-xs text-zinc-400">{m.review_reference}</p>
     {m.enabled&&<form action={pauseStoreMarket} className="flex flex-wrap items-center gap-3"><input type="hidden" name="country" value={m.country_code}/><input type="hidden" name="currency" value={m.currency}/><label className="text-xs"><input type="checkbox" name="pause" value="yes" required/> Confirm pause (also affects unpaid pending orders)</label><button className="rounded border border-white/20 px-3 py-2 text-sm">Pause market</button></form>}
    </div>)}
   </section>
   <section className="space-y-4 rounded-xl border border-white/10 p-5">
    <h2 className="text-xl font-semibold">Approve a destination and product</h2>
    <p className="text-sm text-zinc-400">This configuration supports shipping included in the listed price, no additional shipping tax and zero import duties. Do not activate a destination requiring additional charges. Product tax is shared across all currencies in the destination.</p>
    <form action={saveStoreMarket} className="grid gap-4 sm:grid-cols-2">
     <label>Destination<select name="country" defaultValue="US" required className={input}>{shippingCountries.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
     <label>Payment currency<select name="currency" defaultValue="USD" required className={input}>{SUPPORTED_CURRENCIES.map(c=><option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}</select></label>
     <label className="sm:col-span-2">Published merchant variant<select name="variant" required defaultValue="" className={input}><option value="">Select variant</option>{settings.variants.map(v=><option key={v.id} value={v.id}>{v.name} · {v.sku}</option>)}</select></label>
     <label>Verified inclusive product tax %<input name="rate" type="number" min="0" max="100" step="0.001" required className={input}/></label>
     <label className="sm:col-span-2">Review / approval reference<textarea name="reference" required minLength={12} maxLength={500} className={input}/></label>
     <label className="sm:col-span-2 text-sm"><input name="confirmed" type="checkbox" value="yes" required/> I confirm this variant can be shipped to the destination, shipping is included, the tax rate is verified, no import duties or additional shipping tax apply, and this payment currency is enabled for our merchant account.</label>
     <button disabled={!settings.variants.length} className="rounded-lg bg-amber-300 px-5 py-3 font-semibold text-zinc-950">Approve market & variant</button>
    </form>
   </section>
   <section className="space-y-2 rounded-xl border border-white/10 p-5"><h2 className="text-xl font-semibold">Variant tax and delivery rules</h2>{settings.rules.map(r=><p key={r.country_code+r.variant_id} className="text-sm text-zinc-300">{shippingCountryName(r.country_code)} · {settings.variants.find(v=>v.id===r.variant_id)?.sku??'Inactive or unavailable variant'} · {r.inclusive_rate_percent}% · {r.enabled?'Eligible':'Disabled'}</p>)}</section>
  </>}
 </section>
}
