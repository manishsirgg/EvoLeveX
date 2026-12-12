export function parseYoutubeDuration(value:unknown):number|null {
 if(typeof value!=='string')return null
 const m=/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value)
 if(!m||!m.slice(1).some(x=>x!==undefined))return null
 const seconds=Number(m[1]??0)*86400+Number(m[2]??0)*3600+Number(m[3]??0)*60+Number(m[4]??0)
 return Number.isSafeInteger(seconds)&&seconds>0&&seconds<=2147483647?seconds:null
}
export function parseYoutubeMetadata(value:unknown,id:string){
 if(!value||typeof value!=='object')return null
 const item=value as {id?:unknown;snippet?:{title?:unknown;description?:unknown;publishedAt?:unknown};contentDetails?:{duration?:unknown};status?:{privacyStatus?:unknown;embeddable?:unknown}}
 if(item.id!==id||item.status?.privacyStatus!=='public'||item.status?.embeddable!==true)return null
 const durationSeconds=parseYoutubeDuration(item.contentDetails?.duration)
 const date=item.snippet?.publishedAt
 if(typeof date!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(date)||!Number.isFinite(Date.parse(date)))return null
 if(durationSeconds===null)return null
 return {id,durationSeconds,publishedAt:new Date(date).toISOString(),title:typeof item.snippet?.title==='string'?item.snippet.title:'',description:typeof item.snippet?.description==='string'?item.snippet.description:''}
}
