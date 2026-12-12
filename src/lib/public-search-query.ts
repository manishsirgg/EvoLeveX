export function normalizeSearch(value:unknown):string {
 return typeof value==='string'?value.trim().replace(/\s+/g,' ').slice(0,80):''
}
export function literalSearchPattern(query:string){
 return '%'+query.replace(/[\\%_]/g,c=>'\\'+c)+'%'
}
export const searchModules=['daily','tv','circle','vault','store'] as const
export type SearchModule=typeof searchModules[number]
export function searchModule(value:unknown):SearchModule|'all'{
 return searchModules.find(m=>m===value)??'all'
}
