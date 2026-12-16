export const eventTypes=['unsubscribe','hard_bounce','spam','soft_bounce','delivered','opened','click'] as const
export function parseProviderEvent(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null
 const v=raw as Record<string,unknown>
 const aliases:Record<string,string>={hardBounce:'hard_bounce',softBounce:'soft_bounce',unsubscribed:'unsubscribe'}
 const name=typeof v.event==='string'?v.event:''
 const event=eventTypes.find(x=>x===(Object.hasOwn(aliases,name)?aliases[name]:name))
 const email=typeof v.email==='string'?v.email.trim().toLowerCase():''
 if(!event||!email||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||typeof v.camp_id!=='number'||!Number.isSafeInteger(v.camp_id)||v.camp_id<=0)return null
 const ts=v.ts_event??v.ts
 if(typeof ts!=='number'||!Number.isSafeInteger(ts)||ts<946684800||ts>4102444800)return null
 return {event,email,campaign:String(v.camp_id),at:new Date(ts*1000).toISOString()}
}
