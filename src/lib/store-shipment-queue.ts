export const shipmentQueues = [
 {key:'all',label:'All recent orders'},
 {key:'awaiting',label:'Awaiting fulfilment'},
 {key:'preparing',label:'Preparing'},
 {key:'shipped',label:'Shipped'},
 {key:'delivered',label:'Delivered'},
 {key:'attention',label:'Needs attention'},
 {key:'unpaid',label:'Unpaid / closed'},
 {key:'unknown',label:'Tracking unavailable'},
] as const
export type ShipmentQueue = typeof shipmentQueues[number]['key']
export type ShipmentQueueStatus = Exclude<ShipmentQueue,'all'>
export function parseShipmentQueue(value:unknown):ShipmentQueue {
 return shipmentQueues.some(q=>q.key===value)?value as ShipmentQueue:'all'
}
/** A queue is informational only. The shipment RPC determines write eligibility. */
export function shipmentQueueFor(order:{status:string;payment_status:string},shipmentStatus:string|null,trackingAvailable:boolean):ShipmentQueueStatus {
 if(order.payment_status==='partially_refunded'||order.payment_status==='refunded'||order.status==='refunded'||(order.payment_status==='paid'&&order.status!=='confirmed'))return 'attention'
 if(order.status!=='confirmed'||order.payment_status!=='paid')return shipmentStatus?'attention':'unpaid'
 if(!trackingAvailable)return 'unknown'
 switch(shipmentStatus){
  case null:return 'awaiting'
  case 'processing':case 'packed':return 'preparing'
  case 'shipped':return 'shipped'
  case 'delivered':return 'delivered'
  default:return 'unknown'
 }
}
