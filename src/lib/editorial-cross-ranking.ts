export type CrossEntry={id:string;title:string;slug:string;image:string|null;date:string|null;categoryId:string|null;durationSeconds?:number|null}
export function splitCrossRecommendations(entries:CrossEntry[],categoryId:string|null){
 const unique=[...new Map(entries.map(entry=>[entry.id,entry])).values()]
 const newest=(a:CrossEntry,b:CrossEntry)=>(Date.parse(b.date??'')||0)-(Date.parse(a.date??'')||0)||a.id.localeCompare(b.id)
 const related=categoryId?unique.filter(item=>item.categoryId===categoryId).sort(newest).slice(0,3):[]
 const used=new Set(related.map(item=>item.id))
 const suggested=unique.filter(item=>!used.has(item.id)).sort((a,b)=>Number(Boolean(categoryId&&b.categoryId===categoryId))-Number(Boolean(categoryId&&a.categoryId===categoryId))||newest(a,b)).slice(0,4)
 // With a small library, retain a single relevant item below the content and show
 // a library link in the sidebar rather than repeating the same recommendation.
 return {related,suggested}
}
