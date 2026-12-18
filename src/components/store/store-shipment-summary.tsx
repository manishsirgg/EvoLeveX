import type {StoreShipment} from '@/lib/store-shipment'
import {shipmentTimeline} from '@/lib/store-shipment-timeline'
function timestamp(value:string){
 const date=new Date(value)
 return Number.isNaN(date.valueOf())?'Date unavailable':new Intl.DateTimeFormat('en',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(date)+' UTC'
}
export function StoreShipmentSummary({shipment,error}:{shipment:StoreShipment|null;error:boolean}){
 if(error)return <p role="status" className="text-sm text-zinc-400">Shipment information is currently unavailable. Refresh to check again.</p>
 if(!shipment)return <p className="text-sm text-zinc-400">Awaiting fulfilment. Tracking details will appear when available.</p>
 const timeline=shipmentTimeline(shipment)
 return <div className="space-y-4">
 <ol aria-label="Shipment progress" className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">{timeline.map(stage=><li key={stage.key} aria-current={stage.current?'step':undefined} className={`rounded-md border p-3 text-sm ${stage.completed?'border-emerald-400/40 bg-emerald-400/5 text-emerald-200':stage.current?'border-amber-300/50 text-amber-200':'border-white/10 text-zinc-400'}`}><p className="font-semibold">{stage.label}</p><p className="mt-1 text-xs">{stage.at?<time dateTime={stage.at}>{timestamp(stage.at)}</time>: 'Not yet recorded'}</p>{stage.current&&<p className="mt-1 text-xs font-semibold">Current status</p>}</li>)}</ol>
 {shipment.courier&&shipment.tracking_number&&<dl className="space-y-2 break-words rounded-md border border-white/10 p-4 text-sm"><div><dt className="text-zinc-400">Courier</dt><dd>{shipment.courier}</dd></div><div><dt className="text-zinc-400">Tracking number</dt><dd className="select-all font-mono">{shipment.tracking_number}</dd></div></dl>}
 <p className="text-xs text-zinc-400">Status updated manually by EvoLeveX. Check the courier directly for live tracking.</p>
 </div>
}
