import type {Block,Design,Kind} from './newsletter-design'
export const presetNames=['The Evolution Brief','Evo Intelligence','The Weekend Challenge','Evo Exclusive'] as const
export function newsletterPreset(name:string):Design{
 const block=(kind:Kind,text:string):Block=>({id:crypto.randomUUID(),kind,text,url:'',image:'',align:'left'})
 const layouts:Record<string,{theme:Design['theme'],accent:string,rows:[Kind,string][]}>={
 'The Evolution Brief':{theme:'dark',accent:'#e1b94f',rows:[['heading','The mindset shift'],['text','Your opening insight'],['divider',''],['heading','The weekly strategy'],['text','One practical action'],['article','Featured from Evo Daily'],['quote','The evolution challenge']]},
 'Evo Intelligence':{theme:'light',accent:'#245d91',rows:[['heading','The big idea'],['text','Executive summary'],['divider',''],['heading','Analysis'],['text','Develop the argument'],['quote','Key takeaway'],['article','Further reading']]},
 'The Weekend Challenge':{theme:'dark',accent:'#a99bea',rows:[['heading','Your weekend challenge'],['text','The objective'],['heading','Three actions'],['text','1. Prepare\n2. Execute\n3. Reflect'],['quote','Commit to the standard'],['discussion','Share your progress']]},
 'Evo Exclusive':{theme:'dark',accent:'#e1b94f',rows:[['image','Featured release'],['heading','Introducing something new'],['text','Explain the value'],['product','Featured product'],['button','Explore the release'],['divider',''],['text','Closing note']]}
 }
 const p=layouts[name]??layouts['The Evolution Brief']
 return {theme:p.theme,accent:p.accent,preheader:'',blocks:p.rows.map(([k,t])=>block(k,t))}
}
