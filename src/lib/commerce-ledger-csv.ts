export function ledgerCsv(rows:Record<string,unknown>[]){
 const keys=['event_date','event_type','reference','order_id','currency','amount','billing_country','billing_region'] as const
 const cell=(value:unknown,numeric=false)=>{
  let s=String(value??'')
  if(!numeric&&/^[\s\u0000-\u001f]*[=+\-@]/.test(s))s="'"+s
  return '"'+s.replaceAll('"','""')+'"'
 }
 return [keys.join(','),...rows.map(row=>keys.map(k=>cell(row[k],k==='amount'&&/^-?\d+(\.\d+)?$/.test(String(row[k])))).join(','))].join('\r\n')+'\r\n'
}
