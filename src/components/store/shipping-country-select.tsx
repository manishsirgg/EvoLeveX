import {normalizeShippingCountry,shippingCountries} from '@/lib/shipping-countries'
export function ShippingCountrySelect({value,defaultValue,onChange,className}:{value?:string;defaultValue?:string;onChange?:(value:string)=>void;className?:string}){
 const selected=value===undefined?undefined:normalizeShippingCountry(value)??''
 return <select name="country" required autoComplete="country" className={className} value={selected} defaultValue={value===undefined?normalizeShippingCountry(defaultValue)??'':undefined} onChange={onChange?event=>onChange(event.target.value):undefined}>
   <option value="">Select country</option>
   {shippingCountries.map(country=><option key={country.code} value={country.code}>{country.name}</option>)}
 </select>
}
