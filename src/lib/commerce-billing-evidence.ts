import {normalizeShippingCountry} from './shipping-countries.ts'
import {validGstin} from './commerce-tax-settings.ts'
export const indiaRegions=[['01','Jammu and Kashmir'],['02','Himachal Pradesh'],['03','Punjab'],['04','Chandigarh'],['05','Uttarakhand'],['06','Haryana'],['07','Delhi'],['08','Rajasthan'],['09','Uttar Pradesh'],['10','Bihar'],['11','Sikkim'],['12','Arunachal Pradesh'],['13','Nagaland'],['14','Manipur'],['15','Mizoram'],['16','Tripura'],['17','Meghalaya'],['18','Assam'],['19','West Bengal'],['20','Jharkhand'],['21','Odisha'],['22','Chhattisgarh'],['23','Madhya Pradesh'],['24','Gujarat'],['26','Dadra and Nagar Haveli and Daman and Diu'],['27','Maharashtra'],['29','Karnataka'],['30','Goa'],['31','Lakshadweep'],['32','Kerala'],['33','Tamil Nadu'],['34','Puducherry'],['35','Andaman and Nicobar Islands'],['36','Telangana'],['37','Andhra Pradesh'],['38','Ladakh']] as const
export type BillingEvidence={country:string;region:string;recipient_name:string;address_line:string;city:string;postal_code:string;gstin:string}
export function parseBillingEvidence(raw:unknown):BillingEvidence|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null
 const data=raw as Record<string,unknown>
 const get=(k:string,max:number,required=true)=>{
  const v=data[k]
  return typeof v==='string'&&v.trim().length<=max&&(!required||v.trim().length>0)&&!/[\u0000-\u001f\u007f]/.test(v)?v.trim():null
 }
 const country=normalizeShippingCountry(get('country',2)),region=get('region',100),recipient_name=get('recipient_name',200),address_line=get('address_line',300),city=get('city',120),postal_code=get('postal_code',30,false),gstin=get('gstin',15,false)?.toUpperCase()
 if(!country||!region||!recipient_name||!address_line||!city||postal_code===null||gstin===undefined)return null
 if(country==='IN'){
  const state=indiaRegions.find(([,name])=>name===region)
  if(!state||!/^\d{6}$/.test(postal_code)||gstin&&(!validGstin(gstin)||gstin.slice(0,2)!==state[0]))return null
 }else if(gstin)return null
 return {country,region,recipient_name,address_line,city,postal_code,gstin}
}
