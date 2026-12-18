type ShipmentHistory={status:string;processing_at:string;packed_at:string|null;shipped_at:string|null;delivered_at:string|null}
export function shipmentTimeline(shipment:ShipmentHistory){
 const stages=[{key:'processing',label:'Processing',at:shipment.processing_at},{key:'packed',label:'Packed',at:shipment.packed_at},{key:'shipped',label:'Shipped',at:shipment.shipped_at},{key:'delivered',label:'Delivered',at:shipment.delivered_at}]
 const current=stages.findIndex(s=>s.key===shipment.status)
 return stages.map((stage,i)=>({...stage,current:i===current,completed:current>=i&&Boolean(stage.at)}))
}
