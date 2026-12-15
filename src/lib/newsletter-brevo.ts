import 'server-only'
import {createHash,randomBytes} from 'node:crypto'
export const newsletterOrigin='https://www.evolevex.com'
export const token=()=>randomBytes(32).toString('hex')
export const digest=(value:string)=>createHash('sha256').update(value).digest('hex')
export function confirmationEnabled(){return process.env.NEWSLETTER_CONFIRMATION_ENABLED==='true'&&Boolean(process.env.BREVO_API_KEY&&process.env.NEWSLETTER_SENDER_EMAIL)}
export async function sendConfirmation(email:string,confirmation:string,unsubscribe:string){
 const key=process.env.BREVO_API_KEY,sender=process.env.NEWSLETTER_SENDER_EMAIL
 if(!key||!sender)throw new Error('Newsletter provider not configured')
 const link=new URL('/newsletter/preferences',newsletterOrigin);link.searchParams.set('token',confirmation);link.searchParams.set('mode','confirm')
 const stop=new URL('/newsletter/preferences',newsletterOrigin);stop.searchParams.set('token',unsubscribe);stop.searchParams.set('mode','unsubscribe')
 const response=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':key,'Content-Type':'application/json','accept':'application/json'},body:JSON.stringify({sender:{name:'EvoLeveX',email:sender},to:[{email}],subject:'Confirm your Evolution Brief subscription',textContent:'Confirm your subscription: '+link.href+'\nCancel your request: '+stop.href+'\nIf you did not request this, ignore this email.',htmlContent:'<h1>The Evolution Brief</h1><p>Confirm your request to receive EvoLeveX updates.</p><p><a href="'+link.href.replaceAll('&','&amp;')+'">Confirm subscription</a></p><p><a href="'+stop.href.replaceAll('&','&amp;')+'">Cancel request</a></p><p>If you did not request this, ignore this email.</p>'}),signal:AbortSignal.timeout(10000)})
 if(!response.ok)throw new Error('Confirmation delivery rejected')
}
