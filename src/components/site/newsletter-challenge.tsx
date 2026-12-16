'use client'
import Script from 'next/script'
import {useEffect,useRef,useState} from 'react'
type Widget={render:(el:HTMLElement,options:Record<string,unknown>)=>string,remove:(id:string)=>void}
function widget(){return (window as unknown as {turnstile?:Widget}).turnstile}
export function NewsletterChallenge({onToken,attempt}:{onToken:(token:string)=>void,attempt:number}){
 const sitekey=process.env.NEXT_PUBLIC_NEWSLETTER_TURNSTILE_SITE_KEY
 const container=useRef<HTMLDivElement>(null),[ready,setReady]=useState(false)
 useEffect(()=>{
 if(!ready||!sitekey||!container.current)return
 const api=widget()
 if(!api)return
 onToken('')
 const id=api.render(container.current,{sitekey,action:'newsletter_subscribe',theme:'dark',appearance:'interaction-only',size:'flexible',callback:(token:string)=>onToken(token),'expired-callback':()=>onToken(''),'error-callback':()=>onToken('')})
 return ()=>api.remove(id)
 },[ready,sitekey,attempt,onToken])
 if(!sitekey)return null
 return <><Script id="newsletter-turnstile" src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={()=>setReady(true)}/><div ref={container} className="max-w-full"/><noscript>Enable JavaScript to complete newsletter verification.</noscript></>
}
