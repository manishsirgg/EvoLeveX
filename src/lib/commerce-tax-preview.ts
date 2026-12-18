// All values are non-issued estimates. Do not use this module to charge or issue documents.
import type {DraftItem,DraftOrder,InvoiceDraft} from './commerce-invoice-draft'
import type {Classification} from './admin-commerce-tax-settings'

const normalize=(value:string|null|undefined)=>(value??'').trim().toLowerCase()
const india=(value:string|null)=>['in','india'].includes(normalize(value))
const states:Record<string,string>={
 'jammu and kashmir':'01','himachal pradesh':'02','punjab':'03','chandigarh':'04','uttarakhand':'05','haryana':'06','delhi':'07','rajasthan':'08','uttar pradesh':'09','bihar':'10','sikkim':'11','arunachal pradesh':'12','nagaland':'13','manipur':'14','mizoram':'15','tripura':'16','meghalaya':'17','assam':'18','west bengal':'19','jharkhand':'20','odisha':'21','chhattisgarh':'22','madhya pradesh':'23','gujarat':'24','dadra and nagar haveli and daman and diu':'26','maharashtra':'27','karnataka':'29','goa':'30','lakshadweep':'31','kerala':'32','tamil nadu':'33','puducherry':'34','andaman and nicobar islands':'35','telangana':'36','andhra pradesh':'37','ladakh':'38',
}
const unionTerritories=new Set(['04','26','31','35','38'])
const ebookTitle='Aligned: Navigate Your Path to Purpose, Passion, and Prosperity'
const cents=(value:string|number)=>{
 const s=String(value)
 if(!/^\d+(?:\.\d{1,2})?$/.test(s))return null
 const [whole,fraction='']=s.split('.')
 const n=Number(whole)*100+Number(fraction.padEnd(2,'0'))
 return Number.isSafeInteger(n)&&n<=1_000_000_000_000?n:null
}

export function placeOfSupplyPreview(draft:InvoiceDraft,supplierState:string){
 // Ordinary direct domestic merchandise delivery only. No inference from payment currency or mutable address book.
 if(!draft.items.length||!draft.items.every(i=>i.source==='store')||!india(draft.order.shipping_country))return null
 const state=states[normalize(draft.order.shipping_state)]
 if(!state||!Object.values(states).includes(supplierState))return null
 return {state,name:draft.order.shipping_state!,kind:state!==supplierState?'IGST':unionTerritories.has(state)?'CGST/UTGST':'CGST/SGST'}
}

export function suggestedClassification(item:DraftItem,order:DraftOrder,rules:Classification[]){
 const store=item.source==='store'
 const ebook=item.source==='evo_vault'&&item.product_name_snapshot===ebookTitle
 const group=store?'store':ebook?'ebook':null
 const scope=item.sku_snapshot||item.product_name_snapshot
 // Exact scope match, never a fuzzy name or broad module-wide rule.
 const matches=group&&india(order.shipping_country)?rules.filter(r=>r.catalog_group===group&&r.market==='IN'&&normalize(r.product_scope)===normalize(scope)):[]
 if(matches.length>1)return {code:null,rate:null,reason:'Conflicting draft classifications; resolve them before calculation.'}
 if(matches.length===1){
  const r=matches[0]
  const rate=r.tax_rate===null?null:Number(r.tax_rate)
  return {code:r.classification_code||null,rate: r.treatment==='inclusive'&&r.classification_code&&r.review_reference&&rate!==null&&Number.isFinite(rate)&&rate>=0&&rate<=100?rate:null,reason:'Current saved draft rule; historical applicability and product details still need approval.'}
 }
 if(store&&item.sku_snapshot==='EVX-INTERNAL-TEST-001'){
  const price=cents(item.unit_price)
  return {code:'6109',rate:india(order.shipping_country)&&order.currency==='INR'&&price!==null&&price<=250000?5:null,reason:'Candidate only: knitted/crocheted T-shirt under HSN 6109; 5% scenario for qualifying apparel up to ₹2,500 per piece. Confirm fabric, classification and applicable date.'}
 }
 if(ebook)return {code:'998431',rate:null,reason:'Candidate online book SAC. 5% only if statutory e-book definition is met (electronic version of qualifying printed book); otherwise verify applicable rate. Buyer jurisdiction not inferred.'}
 return {code:null,rate:null,reason:'No exact draft rule or known product candidate. Confirm product attributes and tax classification.'}
}

export function inclusivePreview(value:string|number,rate:number,kind:string){
 const gross=cents(value)
 const bp=Math.round(rate*100)
 if(gross===null||!Number.isFinite(rate)||rate<0||rate>100||Math.abs(rate*100-bp)>1e-6)return null
 if(!['IGST','CGST/SGST','CGST/UTGST'].includes(kind))return null
 const tax=Number((BigInt(gross)*BigInt(bp)+BigInt(Math.floor((10000+bp)/2)))/BigInt(10000+bp))
 const first=Math.floor(tax/2)
 return {gross,tax,net:gross-tax,parts:kind==='IGST'?[{label:'IGST',amount:tax}]:[{label:'CGST',amount:first},{label:kind==='CGST/UTGST'?'UTGST':'SGST',amount:tax-first}]}
}

export function orderDraftEstimates(draft:InvoiceDraft,supplierState:string,rules:Classification[]){
 const place=placeOfSupplyPreview(draft,supplierState)
 const order=draft.order
 const gross=cents(order.total_amount)
 const lineValues=draft.items.map(i=>cents(i.total_price))
 // Do not allocate discounts, shipping, extra tax, foreign FX, refunds or inconsistent totals implicitly.
 const simple=order.currency==='INR'&&order.payment_status==='paid'&&cents(draft.refund_amount)===0&&cents(order.discount_amount)===0&&cents(order.shipping_amount)===0&&cents(order.tax_amount)===0&&gross!==null&&cents(order.subtotal)===gross&&lineValues.every(v=>v!==null)&&lineValues.reduce<number>((sum,v)=>sum+(v??0),0)===gross&&draft.items.every(i=>cents(i.discount_amount)===0&&Number.isSafeInteger(i.quantity)&&i.quantity>0&&cents(i.unit_price)!==null&&cents(i.unit_price)!*i.quantity===cents(i.total_price))
 return {place,lines:draft.items.map(item=>{
  const proposal=suggestedClassification(item,order,rules)
  return {item,proposal,estimate:simple&&place&&proposal.rate!==null?inclusivePreview(item.total_price,proposal.rate,place.kind):null}
 })}
}

// Format example only. Not a sequence allocator and never an issued invoice number.
export function invoiceNumberExample(prefix:string,year:number){
 if(!/^[A-Z0-9]{1,5}$/.test(prefix)||!Number.isInteger(year)||year<2000||year>2098)return null
 return prefix+'/'+String(year).slice(-2)+String(year+1).slice(-2)+'/00001'
}
export function indianFinancialYear(now:Date){
 const fields=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'numeric'}).formatToParts(now)
 const year=Number(fields.find(f=>f.type==='year')?.value)
 return year-(Number(fields.find(f=>f.type==='month')?.value)<4?1:0)
}
