import Link from 'next/link'
import {getCommerceTaxSettings,type Classification} from '@/lib/admin-commerce-tax-settings'
import {taxGroups,taxTreatments} from '@/lib/commerce-tax-settings'
import {saveSupplierSettings,saveTaxClassification} from './actions'

const input='mt-1 block w-full rounded-md border border-white/15 bg-zinc-950 p-3 text-sm text-white'
const labels:Record<string,string>={unreviewed:'Unreviewed',inclusive:'Tax inclusive',exclusive:'Tax exclusive',zero_rated:'Zero rated',exempt:'Exempt'}
function RuleForm({rule}:{rule?:Classification}){
 return <form action={saveTaxClassification} className="space-y-3 rounded-lg border border-white/10 bg-zinc-900/40 p-4">
  <input type="hidden" name="id" value={rule?.id??''}/>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
   <label className="text-sm">Catalog area<select name="catalog_group" defaultValue={rule?.catalog_group??'store'} className={input}>{taxGroups.map(g=><option key={g.key} value={g.key}>{g.label}</option>)}</select></label>
   <label className="text-sm">Product or classification scope<input name="product_scope" defaultValue={rule?.product_scope??''} required maxLength={200} className={input}/></label>
   <label className="text-sm">Destination country (ISO code)<input name="market" defaultValue={rule?.market??'IN'} required maxLength={2} pattern="[A-Za-z]{2}" className={input}/></label>
   <label className="text-sm">HSN / SAC<input name="classification_code" defaultValue={rule?.classification_code??''} maxLength={8} inputMode="numeric" className={input}/></label>
   <label className="text-sm">Tax treatment<select name="treatment" defaultValue={rule?.treatment??'unreviewed'} className={input}>{taxTreatments.map(t=><option key={t} value={t}>{labels[t]}</option>)}</select></label>
   <label className="text-sm">Tax rate (%)<input name="tax_rate" type="number" min="0" max="100" step="0.01" defaultValue={rule?.tax_rate??''} className={input}/></label>
  </div>
  <label className="block text-sm">Accountant / policy reference<input name="review_reference" defaultValue={rule?.review_reference??''} maxLength={500} className={input}/></label>
  <button type="submit" className="button-secondary px-4 py-2 text-sm font-bold">{rule?'Save draft classification':'Add draft classification'}</button>
 </form>
}
export default async function CommerceTaxPage({searchParams}:{searchParams:Promise<{result?:string}>}){
 const {supplier,classifications,error}=await getCommerceTaxSettings()
 const result=(await searchParams).result
 return <section className="space-y-6">
  <div><Link href="/admin" className="text-sm font-semibold text-amber-300">← Dashboard</Link><h1 className="mt-3 text-3xl font-semibold">Tax & invoicing</h1><p className="mt-2 text-sm text-zinc-400">Shared supplier details and draft tax classifications for Store, Vault and future courses.</p></div>
  <Link href="/admin/commerce/compliance" className="block text-sm font-semibold text-amber-300">Effective-dated tax proposals, export reviews and accounting CSV →</Link>
  <Link href="/admin/commerce/audit" className="text-sm font-semibold text-amber-300">Review commerce audit and order invoice drafts →</Link>
  <p role="status" className="rounded-lg border border-amber-300/30 p-4 text-sm text-amber-200">Draft configuration only. Changes here do not change checkout taxes, authorize international sales, or issue tax invoices.</p>
  {result==='supplier_saved'||result==='classification_saved'?<p role="status" className="rounded-md border border-emerald-400/30 p-4 text-emerald-200">Configuration saved.</p>:result==='save_failed'?<p role="alert" className="rounded-md border border-rose-400/30 p-4 text-rose-200">Could not save. Check field formats, duplicate scopes and database availability.</p>:null}
  {error||!supplier?<p role="alert" className="rounded-md border border-rose-400/30 p-5 text-rose-200">Invoicing settings are unavailable. Complete the database setup before editing.</p>:<>
  <form action={saveSupplierSettings} className="space-y-4 rounded-lg border border-white/10 bg-zinc-900/40 p-5">
   <h2 className="text-xl font-semibold">Supplier identity</h2>
   <div className="grid gap-4 md:grid-cols-2">
    <label className="text-sm">Registered legal name<input name="legal_name" defaultValue={supplier.legal_name} maxLength={200} className={input}/></label>
    <label className="text-sm">Trade name<input name="trade_name" defaultValue={supplier.trade_name} maxLength={200} className={input}/></label>
    <label className="text-sm">GSTIN<input name="gstin" defaultValue={supplier.gstin} maxLength={15} className={input}/></label>
    <label className="text-sm">GST registration type<select name="registration_type" defaultValue={supplier.registration_type} className={input}><option value="unconfirmed">Not confirmed</option><option value="regular">Regular</option><option value="composition">Composition</option></select></label>
    <label className="text-sm md:col-span-2">Registered address<textarea name="registered_address" defaultValue={supplier.registered_address} maxLength={1000} rows={3} className={input}/></label>
    <label className="text-sm">Proposed invoice prefix<input name="invoice_prefix" defaultValue={supplier.invoice_prefix} required maxLength={5} className={input}/></label>
    <label className="text-sm">GST certificate / review reference<input name="review_reference" defaultValue={supplier.review_reference} maxLength={500} className={input}/></label>
   </div>
   <p className="text-xs text-zinc-400">GST state code: {supplier.state_code||'Not recorded'} · A valid GSTIN format does not verify registration status.</p>
   <button className="button-primary px-4 py-3 text-sm font-bold" type="submit">Save supplier configuration</button>
  </form>
  <section className="space-y-3"><h2 className="text-xl font-semibold">Product tax classifications</h2><p className="text-sm text-zinc-400">Use exact variant SKU (or exact recorded product title when no SKU exists), plus destination country, to link a proposed rule to the invoice draft. Do not enter broad names or use the currency as the country. The stored references are for review, not automatic tax authority. Showing up to 100 records.</p><div className="rounded-lg border border-white/10 p-4 text-sm space-y-2"><h3 className="font-semibold">Research-backed classification candidates — not approved</h3><p>Test T-shirt: HSN 6109 if knitted or crocheted; qualifying apparel at the lower price threshold has a 5% rate. <a className="text-amber-300 underline" href="https://content.dgft.gov.in/Website/Notification_ITCHS.pdf">DGFT tariff</a> · <a className="text-amber-300 underline" href="https://www.courier.cbic.gov.in/advisory/2025/NOTIFICATION%20NO.%209_2025-INTEGRATED%20TAX%20%28RATE%29%20-1759486719.pdf">GST rate notification</a>.</p><p>Online books: candidate SAC 998431; 5% only for a qualifying electronic version of a printed book. <a className="text-amber-300 underline" href="https://gstcouncil.gov.in/sites/default/files/2024-02/gstservicerates.pdf">Service rates</a>.</p><p>Future training: candidate SAC 999293 for commercial coaching; recorded video products may require a different classification. <a className="text-amber-300 underline" href="https://www.gstcouncil.gov.in/sites/default/files/2024-02/explanatory_notes_01oct19.pdf">Classification notes</a>.</p><p>Verify the current notification, product attributes, effective dates, buyer jurisdiction and any registration/export requirements before using a rule for statutory documents.</p></div>{classifications.map(rule=><RuleForm key={rule.id} rule={rule}/>)}<RuleForm/></section>
  </>}
 </section>
}
