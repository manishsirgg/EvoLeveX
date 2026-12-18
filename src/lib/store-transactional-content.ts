export type StoreMessageEvent='confirmed'|'shipped'|'delivered'
export function isStoreMessageEvent(value:unknown):value is StoreMessageEvent {
 return value==='confirmed'||value==='shipped'||value==='delivered'
}
export function storeMessageContent(event:StoreMessageEvent,orderId:string,amount:string,currency:string){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId))throw new Error('Invalid order')
 const reference='EVX-'+orderId.replaceAll('-','').slice(0,10).toUpperCase()
 const link='https://www.evolevex.com/account/orders/'+orderId
 const heading=event==='confirmed'?'Payment received — order confirmed':event==='shipped'?'Your order has shipped':'Your order has been marked delivered'
 const detail=event==='confirmed'?'Payment received: '+currency+' '+amount+'. We will update your account as fulfilment progresses.':event==='shipped'?'Your courier and tracking details are available in your account.':'Check your order details and contact support if you have not received it.'
 const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
 return {subject:heading+' | '+reference,textContent:heading+'\nOrder '+reference+'\n'+detail+'\nView current order status: '+link,htmlContent:'<div style="font-family:Arial,sans-serif;max-width:580px;margin:auto;background:#111216;color:#fff;padding:28px"><p style="color:#e8bd55;font-weight:bold">EvoLeveX · Evo Store</p><h1>'+escape(heading)+'</h1><p>Order '+reference+'</p><p>'+escape(detail)+'</p><p><a style="color:#111;background:#e8bd55;padding:12px 18px;display:inline-block;text-decoration:none" href="'+link+'">View order</a></p><p style="font-size:12px;color:#b6b6b6">This is a transactional update about your purchase, not a newsletter.</p></div>'}
}
