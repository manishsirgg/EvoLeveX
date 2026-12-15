import type {Kind} from './newsletter-design'
export type EditorialItem={id:string,kind:Kind,title:string,url:string,image:string}
export function recommend(items:EditorialItem[],topic:string){
 const words=[...new Set(topic.toLowerCase().match(/[a-z0-9]{3,}/g)??[])].filter(w=>!['the','and','for','with','your','about'].includes(w))
 const rank=(item:EditorialItem)=>words.filter(w=>item.title.toLowerCase().includes(w)).length
 return ['article','video','discussion','vault','product'].flatMap(kind=>items.filter(x=>x.kind===kind).sort((a,b)=>rank(b)-rank(a)).slice(0,1))
}
export function editorialPrompts(topic:string){
 const t=topic.trim().slice(0,100)||'Deliberate growth'
 return {subjects:[t,'The Evolution Brief: '+t,'A practical perspective on '+t],preheader:'One insight, one strategy and one action for your week.',sections:['The mindset shift: '+t,'The weekly strategy','One action to take this week']}
}
