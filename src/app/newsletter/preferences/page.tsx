import type {Metadata} from 'next'
import {changePreference} from './actions'
import {NewsletterPreferenceMarker} from '@/components/site/newsletter-preference-marker'
export const metadata:Metadata={title:'Newsletter preferences',robots:{index:false,follow:false},referrer:'no-referrer'}
export default async function Preferences({searchParams}:{searchParams:Promise<{token?:string,mode?:string,result?:string}>}){
 const {token,mode,result}=await searchParams
 const valid=typeof token==='string'&&/^[a-f0-9]{64}$/.test(token)&&['confirm','unsubscribe'].includes(mode??'')
 return <main className="mx-auto max-w-xl p-8 text-white"><h1 className="text-3xl font-bold">The Evolution Brief</h1>{result?<>{(result==='confirmed'||result==='unsubscribed')&&<NewsletterPreferenceMarker subscribed={result==='confirmed'}/>}<p role="status" className="mt-5">{result==='confirmed'?'Your subscription is confirmed.':result==='unsubscribed'?'Your subscription has been cancelled.': 'This link is invalid or expired. Request a new confirmation on the newsletter page.'}</p></>:valid?<form action={changePreference} className="mt-6 grid gap-4"><input type="hidden" name="token" value={token}/><input type="hidden" name="mode" value={mode}/><p>{mode==='confirm'?'Confirm that you want to receive newsletter updates.':'Cancel your newsletter subscription.'}</p><button className="button-primary p-3">{mode==='confirm'?'Confirm subscription':'Unsubscribe'}</button></form>:<p className="mt-5">Invalid link.</p>}<a className="mt-6 block text-amber-300" href="/newsletter">Return to newsletter</a></main>
}
