import type {StoreSupportRequest} from '@/lib/store-support-read'
import {requestTypes,requestStateLabels,type RequestType} from '@/lib/store-support-requests'
import {submitStoreRequest,withdrawStoreRequest} from './support-actions'
export function OrderSupportPanel({orderId,options,requests,error,result}:{orderId:string;options:RequestType[];requests:StoreSupportRequest[];error:boolean;result?:string}){
 const open=requests.some(r=>r.state==='requested'||r.state==='in_review')
 const messages:Record<string,string>={submitted:'Your request has been submitted for review.',withdrawn:'Your request has been withdrawn.',already_open:'There is already an open request for this order.',ineligible:'That request type is no longer available. Check the latest order status.',failed:'The request could not be confirmed. Check the request history before retrying.'}
 return <section className="space-y-4 rounded-lg border border-white/10 bg-zinc-900/40 p-5">
  <h2 className="text-xl font-semibold">Order support</h2>
  {result&&messages[result]&&<p role="status" className="rounded-md border border-amber-300/30 p-3 text-sm text-amber-100">{messages[result]}</p>}
  {error?<p role="alert" className="text-sm text-zinc-400">Request history is unavailable. Try again shortly.</p>:<>
   {requests.map(r=><article key={r.id} className="space-y-2 rounded-md border border-white/10 p-4"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{requestTypes.find(t=>t.key===r.request_type)?.label}</h3><span className="text-sm text-amber-300">{requestStateLabels[r.state]??r.state}</span></div><p className="whitespace-pre-wrap break-words text-sm text-zinc-300">{r.reason}</p>{r.response&&<p className="whitespace-pre-wrap break-words text-sm text-zinc-200">Response: {r.response}</p>}{(r.state==='requested'||r.state==='in_review')&&<form action={withdrawStoreRequest.bind(null,orderId)}><input type="hidden" name="request_id" value={r.id}/><button className="text-sm font-semibold text-zinc-300 underline" type="submit">Withdraw request</button></form>}</article>)}
   {!open&&options.length>0&&<form action={submitStoreRequest.bind(null,orderId)} className="space-y-3"><label className="block text-sm">Request type<select className="mt-1 block w-full rounded-md border border-white/20 bg-zinc-950 p-3" name="request_type">{options.map(key=><option key={key} value={key}>{requestTypes.find(t=>t.key===key)?.label}</option>)}</select></label><label className="block text-sm">Reason<textarea name="reason" required minLength={10} maxLength={1000} rows={4} className="mt-1 block w-full rounded-md border border-white/20 bg-zinc-950 p-3"/></label><button type="submit" className="button-secondary px-4 py-3 text-sm">Submit request</button></form>}
   {!open&&!options.length&&!requests.length&&<p className="text-sm text-zinc-400">No self-service request type is available for the current order status.</p>}
  </>}
  <p className="text-xs leading-5 text-zinc-400">Submitting or withdrawing a request does not cancel an order, stop dispatch, issue a refund or arrange a return. The support team reviews the circumstances; payment status is shown separately.</p>
 </section>
}
