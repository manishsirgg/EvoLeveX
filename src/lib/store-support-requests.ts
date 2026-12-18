export const requestTypes=[
 {key:'cancel',label:'Cancellation request'},
 {key:'refund',label:'Refund request'},
 {key:'return',label:'Return request'},
 {key:'replacement',label:'Replacement request'},
] as const
export type RequestType=typeof requestTypes[number]['key']
export const openRequestStates=['requested','in_review'] as const
export const requestStateLabels:Record<string,string>={requested:'Submitted',in_review:'Under review',resolved:'Resolved',declined:'Declined',withdrawn:'Withdrawn'}
export function eligibleStoreRequests(order:{status:string;payment_status:string;items:{source:string}[]},shipmentStatus:string|null,shipmentAvailable:boolean):RequestType[]{
 if(!order.items.length||!order.items.every(i=>i.source==='store')||!['paid','partially_refunded'].includes(order.payment_status))return []
 if(order.status==='cancelled')return ['refund']
 if(order.status!=='confirmed')return []
 const options:RequestType[]=['refund']
 if(shipmentAvailable&&(shipmentStatus===null||shipmentStatus==='processing'||shipmentStatus==='packed'))options.unshift('cancel')
 if(shipmentStatus==='shipped'||shipmentStatus==='delivered')options.push('return','replacement')
 return options
}
export function validRequestId(value:unknown):value is string{
 return typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}
export function parseRequestText(value:unknown,min:number,max:number){
 if(typeof value!=='string')return null
 const text=value.trim()
 return text.length>=min&&text.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)?text:null
}
export function validStaffTransition(from:string,to:string){
 return (from==='requested'&&['in_review','declined'].includes(to))||(from==='in_review'&&['resolved','declined'].includes(to))
}
