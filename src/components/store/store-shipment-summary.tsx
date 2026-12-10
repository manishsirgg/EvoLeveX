import type {StoreShipment} from '@/lib/store-shipment'
const stages=['processing','packed','shipped','delivered']
export function StoreShipmentSummary({shipment,error}:{shipment:StoreShipment|null;error:boolean}){
 if(error)return <p role="status" className="text-sm text-zinc-400">Shipment information is currently unavailable.</p>
 if(!shipment)return <p className="text-sm text-zinc-400">Shipment details have not been recorded yet.</p>
 const current=stages.indexOf(shipment.status)
 return <div className="space-y-4">
 <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">{stages.map((stage,i)=><li key={stage} aria-current={i===current?'step':undefined} className={`border p-3 text-sm capitalize ${i<=current?'border-amber-300/50 text-amber-200':'border-white/10 text-zinc-400'}`}>{stage}</li>)}</ol>
 {shipment.courier&&shipment.tracking_number&&<dl className="space-y-2 break-words text-sm"><div><dt className="text-zinc-400">Courier</dt><dd>{shipment.courier}</dd></div><div><dt className="text-zinc-400">Tracking number</dt><dd>{shipment.tracking_number}</dd></div></dl>}
 <p className="text-xs text-zinc-400">Status updated manually by EvoLeveX. Check the courier directly for live tracking.</p>
 </div>
}
