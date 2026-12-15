import 'server-only'
import {createHmac} from 'node:crypto'
import {isIP} from 'node:net'
export function requestFingerprint(headers:Headers){
 const secret=process.env.NEWSLETTER_RATE_LIMIT_SECRET
 if(!secret||secret.length<32)return null
 // Only trust the Vercel-overwritten forwarding header on the Vercel deployment.
 const ip=process.env.VERCEL==='1'?headers.get('x-forwarded-for')?.trim():''
 if(!ip||!isIP(ip))return null
 return createHmac('sha256',secret).update(ip).digest('hex')
}
export async function verifyNewsletterChallenge(value:unknown){
 const secret=process.env.NEWSLETTER_TURNSTILE_SECRET_KEY
 if(!secret||typeof value!=='string'||!value||value.length>2048)return false
 try{
 const response=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret,response:value}),signal:AbortSignal.timeout(8000),cache:'no-store'})
 if(!response.ok)return false
 const result=await response.json()
 return result.success===true&&result.action==='newsletter_subscribe'&&['evolevex.com','www.evolevex.com'].includes(result.hostname)
 }catch{return false}
}
