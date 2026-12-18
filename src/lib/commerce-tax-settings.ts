export const taxGroups=[
 {key:'store',label:'Evo Store merchandise'},
 {key:'physical_book',label:'Vault physical books'},
 {key:'ebook',label:'Vault e-books'},
 {key:'course',label:'Courses'},
] as const
export const taxTreatments=['unreviewed','inclusive','exclusive','zero_rated','exempt'] as const
export function validGstin(value:string){
 if(!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(value))return false
 const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
 let total=0,factor=2
 for(let i=value.length-2;i>=0;i--){
  const product=alphabet.indexOf(value[i])*factor
  total+=Math.floor(product/36)+product%36
  factor=factor===2?1:2
 }
 return alphabet[(36-total%36)%36]===value.at(-1)
}
const field=(form:FormData,key:string,max:number)=>{
 const raw=form.get(key)
 if(typeof raw!=='string')throw new Error('Invalid '+key)
 const value=raw.trim()
 if(value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))throw new Error('Invalid '+key)
 return value
}
export function parseSupplierSettings(form:FormData){
 const legal_name=field(form,'legal_name',200),trade_name=field(form,'trade_name',200),gstin=field(form,'gstin',15).toUpperCase(),registered_address=field(form,'registered_address',1000),registration_type=field(form,'registration_type',20),review_reference=field(form,'review_reference',500)
 const invoice_prefix=field(form,'invoice_prefix',5).toUpperCase()
 if(gstin&&!validGstin(gstin))throw new Error('Invalid GSTIN')
 if(!['unconfirmed','regular','composition'].includes(registration_type))throw new Error('Invalid registration type')
 if(!/^[A-Z0-9]{1,5}$/.test(invoice_prefix))throw new Error('Invalid invoice prefix')
 return {legal_name,trade_name,gstin,registered_address,registration_type,review_reference,invoice_prefix,state_code:gstin.slice(0,2)}
}
export function parseTaxClassification(form:FormData){
 const id=field(form,'id',36),catalog_group=field(form,'catalog_group',30),product_scope=field(form,'product_scope',200),market=field(form,'market',2).toUpperCase(),classification_code=field(form,'classification_code',8),treatment=field(form,'treatment',20),rawRate=field(form,'tax_rate',6),review_reference=field(form,'review_reference',500)
 if(id&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))throw new Error('Invalid classification id')
 if(!taxGroups.some(g=>g.key===catalog_group)||!product_scope||!/^[A-Z]{2}$/.test(market))throw new Error('Invalid product scope or country')
 if(classification_code&&!/^(?:\d{4}|\d{6}|\d{8})$/.test(classification_code))throw new Error('Invalid HSN/SAC')
 if(!taxTreatments.some(t=>t===treatment))throw new Error('Invalid treatment')
 if(rawRate&&!/^(?:\d{1,3})(?:\.\d{1,2})?$/.test(rawRate))throw new Error('Invalid tax rate')
 const tax_rate=rawRate===''?null:Number(rawRate)
 if(tax_rate!==null&&(tax_rate<0||tax_rate>100))throw new Error('Invalid tax rate')
 if(['zero_rated','exempt'].includes(treatment)&&tax_rate!==0)throw new Error('Zero rate required')
 return {id,values:{catalog_group,product_scope,market,classification_code,treatment,tax_rate,review_reference}}
}
