'use client'
import Link from 'next/link'
import {usePathname} from 'next/navigation'
import {HomeIcon} from './home-icon'
import {isModulePath} from './navigation-state'
const tabs=[{href:'/',label:'Home',icon:'home'},{href:'/daily',label:'Explore',icon:'daily'},{href:'/tv',label:'TV',icon:'tv'},{href:'/circle',label:'Circle',icon:'circle'},{href:'/account',label:'Account',icon:'account'}]
export function MobileTabBar(){
 const path=usePathname()
 if(path==='/store/checkout'||path==='/store/cart'||path==='/circle/new')return null
 return <nav className="experience-mobile-tabs" aria-label="Quick mobile navigation">{tabs.map(t=>{
 const active=t.href==='/'?path==='/':isModulePath(path,t.href)
 return <Link key={t.href} href={t.href} aria-current={active?'page':undefined}><HomeIcon name={t.icon}/><span>{t.label}</span></Link>
 })}</nav>
}
