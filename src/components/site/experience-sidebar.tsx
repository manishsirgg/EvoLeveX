'use client'
import Link from 'next/link'
import {usePathname} from 'next/navigation'
import {useState} from 'react'
import {HomeIcon} from './home-icon'
import {ecosystemLinks} from './site-links'
import {isModulePath} from './navigation-state'
const links=[{href:'/',label:'Home',icon:'home'},{href:'/search',label:'Search',icon:'search'},...ecosystemLinks.map(l=>({...l,icon:l.href.slice(1)})),{href:'/newsletter?source=sidebar',label:'Newsletter',icon:'newsletter'},{href:'/account',label:'Account',icon:'account'}]
export function ExperienceSidebar(){
 const path=usePathname()
 const [compact,setCompact]=useState(false)
 if(['/store/cart','/store/checkout','/circle/new'].some(route=>isModulePath(path,route)))return null
 return <aside className="experience-sidebar" data-compact={compact}>
 <button type="button" className="experience-sidebar-toggle" aria-label={compact?'Expand sidebar':'Collapse sidebar'} aria-expanded={!compact} aria-controls="experience-side-links" onClick={()=>setCompact(v=>!v)}><span aria-hidden="true">{compact?'»':'«'}</span><span className="experience-side-label">Explore</span></button>
 <nav id="experience-side-links" aria-label="EvoLeveX workspace navigation">
 {links.map(l=>{
 const active=l.href==='/'?path==='/':isModulePath(path,l.href.split('?')[0])
 return <Link key={l.href} href={l.href} aria-label={l.label} title={l.label} aria-current={active?(path===l.href?'page':'location'):undefined}><HomeIcon name={l.icon}/><span className="experience-side-label">{l.label}</span></Link>
 })}
 </nav>
 <p className="experience-side-motto">Evolve.<br/>Elevate.<br/>Excel.</p>
 </aside>
}
