import {parseDesign,plainText} from './newsletter-design'
export function readyEdition(row:{title:string,subject:string,status:string,design:unknown}){
 const design=parseDesign(row.design)
 if(row.status!=='ready'||!row.title.trim()||!row.subject.trim()||!design||!plainText(design).trim())return null
 return {title:row.title,subject:row.subject,design}
}
export function scheduledTime(value:string,now=Date.now()){
 // HTML datetime-local in this workspace is explicitly India Standard Time.
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return null
 const date=new Date(value+':00+05:30')
 if(!Number.isFinite(date.getTime())||date.getTime()<=now)return null
 const roundtrip=new Date(date.getTime()+330*60000).toISOString().slice(0,16)
 return roundtrip===value?date.toISOString():null
}
