'use server'
import {requireAdmin} from '@/lib/admin-auth'
import {createServiceRoleClient} from '@/lib/supabase/service-role'
import {parseTaxClassification} from '@/lib/commerce-tax-settings'
import {normalizeShippingCountry} from '@/lib/shipping-countries'
import {redirect} from 'next/navigation'
const path='/admin/commerce/compliance'
const read=(f:FormData,key:string,max:number,required=false)=>{
 const v=f.get(key)
 if(typeof v!=='string'||v.trim().length>max||(required&&!v.trim()))throw Error('Invalid field')
 return v.trim()
}
const date=(value:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value
export async function addRuleVersion(f:FormData){
 const actor=await requireAdmin()
 let ok=false
 try{
  f.set('id','')
  const {values}=parseTaxClassification(f)
  const effective_from=read(f,'effective_from',10,true),until=read(f,'effective_until',10),source_reference=read(f,'source_reference',500,true)
  if(!date(effective_from)||(until&&(!date(until)||until<effective_from))||!values.classification_code||values.tax_rate===null||values.treatment==='unreviewed'||!normalizeShippingCountry(values.market))throw Error('Invalid rule')
  const r=await createServiceRoleClient().from('evo_commerce_tax_rule_versions').insert({...values,effective_from,effective_until:until||null,source_reference,created_by:actor.id})
  ok=!r.error
 }catch{}
 redirect(path+'?result='+(ok?'saved':'failed'))
}
export async function addExportReview(f:FormData){
 const actor=await requireAdmin()
 let ok=false
 try{
  const market=normalizeShippingCountry(read(f,'market',2,true)),catalog_group=read(f,'catalog_group',30,true),year=Number(read(f,'financial_year',4,true))
  if(!market||market==='IN'||!['store','physical_book','ebook','course'].includes(catalog_group)||!Number.isInteger(year)||year<2020||year>2099)throw Error('Invalid review')
  const r=await createServiceRoleClient().from('evo_commerce_export_reviews').insert({market,catalog_group,financial_year:year,lut_reference:read(f,'lut_reference',500),iec_reference:read(f,'iec_reference',500),destination_policy:read(f,'destination_policy',1000),remittance_policy:read(f,'remittance_policy',1000),review_reference:read(f,'review_reference',500),created_by:actor.id})
  ok=!r.error
 }catch{}
 redirect(path+'?result='+(ok?'saved':'failed'))
}
