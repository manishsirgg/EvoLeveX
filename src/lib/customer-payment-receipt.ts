import type {CustomerOrderDetail,CustomerPayment} from './customer-orders'

export function receiptPayments(order:Pick<CustomerOrderDetail,'payment_status'|'currency'|'payments'>):CustomerPayment[]{
 if(!['paid','partially_refunded','refunded'].includes(order.payment_status))return []
 return order.payments.filter(p=>Boolean(p.paid_at)&&['paid','partially_refunded','refunded'].includes(p.status)&&p.currency.trim()===order.currency.trim()&&Number.isFinite(Number(p.amount))&&Number(p.amount)>0)
}
const esc=(value:unknown)=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
function date(value:string|null){
 if(!value)return 'Not recorded'
 const time=new Date(value)
 return Number.isNaN(time.getTime())?'Not recorded':new Intl.DateTimeFormat('en',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(time)+' UTC'
}
function amount(value:string|number,currency:string){
 const number=Number(value)
 if(!Number.isFinite(number))return 'Not recorded'
 try{return new Intl.NumberFormat('en',{style:'currency',currency:currency.trim(),currencyDisplay:'code'}).format(number)}
 catch{return esc(currency)+' '+esc(value)}
}
function label(value:string){return esc(value.replaceAll('_',' '))}
export function paymentReceiptHtml(order:CustomerOrderDetail,download:boolean){
 const payments=receiptPayments(order)
 if(!payments.length)throw new Error('No recorded payment')
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(order.id))throw new Error('Invalid order')
 const ref='EVX-'+order.id.replaceAll('-','').slice(0,10).toUpperCase()
 const currency=order.currency.trim()
 const physical=order.items.some(i=>i.source==='store')
 const address=[order.shipping_name,order.shipping_address_line1,order.shipping_address_line2,order.shipping_landmark,[order.shipping_city,order.shipping_state,order.shipping_postal_code].filter(Boolean).join(', '),order.shipping_country].filter(Boolean).map(esc).join('<br>')
 const rows=order.items.map(i=>'<tr><td>'+esc(i.product_name_snapshot)+(i.sku_snapshot?'<small>SKU: '+esc(i.sku_snapshot)+'</small>':'')+'</td><td>'+esc(i.quantity)+'</td><td>'+esc(amount(i.unit_price,currency))+'</td><td>'+esc(amount(i.total_price,currency))+'</td></tr>').join('')
 const paymentRows=payments.map(p=>'<section class="payment"><h3>'+esc(p.provider==='razorpay'?'Razorpay':p.provider)+'</h3><dl><dt>Payment status</dt><dd>'+label(p.status)+'</dd><dt>Amount received</dt><dd>'+esc(amount(p.amount,p.currency))+'</dd><dt>Paid on</dt><dd>'+esc(date(p.paid_at))+'</dd><dt>Refund recorded</dt><dd>'+esc(amount(p.refunded_amount,p.currency))+'</dd>'+(p.refunded_at?'<dt>Refund updated</dt><dd>'+esc(date(p.refunded_at))+'</dd>':'')+'</dl></section>').join('')
 const details='<dl><dt>Subtotal</dt><dd>'+esc(amount(order.subtotal,currency))+'</dd><dt>Discount</dt><dd>'+esc(amount(order.discount_amount,currency))+'</dd><dt>Shipping charged separately</dt><dd>'+esc(amount(order.shipping_amount,currency))+'</dd><dt>'+(physical?'Additional tax charged':'Tax charged')+'</dt><dd>'+esc(amount(order.tax_amount,currency))+'</dd><dt class="total">Order total</dt><dd class="total">'+esc(amount(order.total_amount,currency))+'</dd></dl>'
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Payment receipt '+ref+'</title><style>body{font:15px system-ui,sans-serif;color:#181818;background:#f5f5f4;margin:0}main{max-width:760px;margin:24px auto;background:#fff;border:1px solid #ddd;padding:32px;box-sizing:border-box}header{border-bottom:3px solid #c6a04e;padding-bottom:16px}h1{margin:12px 0 6px;font-size:28px}h2{font-size:18px;margin:24px 0 10px}h3{font-size:16px;margin:8px 0}p{line-height:1.5}.brand{font-weight:800;font-size:20px;letter-spacing:.04em}.meta{color:#555}.notice{border:1px solid #ddd;padding:12px;margin-top:20px}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{padding:10px 5px;border-bottom:1px solid #ddd;text-align:left;overflow-wrap:anywhere}th:first-child{width:42%}th:not(:first-child),td:not(:first-child){text-align:right}small{display:block;color:#555}dl{display:grid;grid-template-columns:1fr auto;gap:9px 15px}dd{margin:0;text-align:right}.total{font-size:18px;font-weight:700;border-top:1px solid #bbb;padding-top:10px}.payment{border:1px solid #ddd;padding:12px;margin-bottom:10px;break-inside:avoid}a{color:#594000}.actions{margin-bottom:20px}address{font-style:normal;line-height:1.6;overflow-wrap:anywhere}@media(max-width:600px){main{margin:0;padding:15px}th,td{font-size:12px;padding:8px 3px}}@media print{body{background:white}main{width:100%;max-width:none;border:0;margin:0;padding:0}.actions{display:none}tr{break-inside:avoid}thead{display:table-header-group}@page{margin:15mm}}</style></head><body><main>'+(download?'':'<nav class="actions"><a href="/account/orders/'+order.id+'">Back to order</a> · <a href="?download=1">Download receipt (HTML)</a><p class="meta">To save as PDF, use your browser’s Print command and select Save as PDF.</p></nav>')+'<header><div class="brand">EvoLeveX</div><h1>Payment receipt</h1><p class="meta">Order '+ref+' · '+esc(date(order.created_at))+'</p><p>Order status: '+label(order.status)+' · Payment status: '+label(order.payment_status)+'</p></header><h2>Order items</h2><table><thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Total</th></tr></thead><tbody>'+rows+'</tbody></table><h2>Order summary</h2>'+details+(physical&&address?'<h2>Delivery address</h2><address>'+address+'</address>':'')+'<h2>Recorded payments</h2>'+paymentRows+'<p class="notice">This is a payment receipt, not a GST tax invoice or credit note. Amounts are based on recorded order and payment data; check your account for current order status and subsequent refunds.</p></main></body></html>'
}
