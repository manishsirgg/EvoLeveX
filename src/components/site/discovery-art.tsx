'use client'
import Image from 'next/image'
import {useState} from 'react'
const photographicAssets=new Set(['psychology','dating-relationships','discipline-focus','body-performance','style-grooming','social-dynamics','wealth-finance','life-strategy','circle','store','tv','vault'])
export function DiscoveryArt({name,className}:{name:string;className?:string}){
 const [failed,setFailed]=useState(false)
 const photographic=photographicAssets.has(name)&&!failed
 return <Image className={className} src={`/brand/discovery/${name}.${photographic?'webp':'svg'}`} alt="" width={512} height={256} unoptimized loading="lazy" onError={()=>{if(photographic)setFailed(true)}}/>
}
