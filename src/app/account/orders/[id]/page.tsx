import Link from 'next/link'
import {getStoreShipment} from '@/lib/store-shipment'
import {StoreShipmentSummary} from '@/components/store/store-shipment-summary'
import { notFound, redirect } from 'next/navigation'

import { createClient } from '@/lib/supabase/server'
import { getCustomerOrder, isExpiredCheckout, orderReference } from '@/lib/customer-orders'
import {OrderStatusRefresh} from '../order-status-refresh'
import {customerOrderOutcome} from '@/lib/customer-order-outcome'
import {receiptPayments} from '@/lib/customer-payment-receipt'
import {getCustomerSupportRequests} from '@/lib/store-support-read'
import {eligibleStoreRequests} from '@/lib/store-support-requests'
import {OrderSupportPanel} from './support-panel'
import { dateTime, Definition, money, StatusBadge } from '../order-ui'

export default async function OrderDetailPage({ params,searchParams }: { params: Promise<{ id: string }>;searchParams:Promise<{support?:string}> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) redirect('/auth/login')
  const result = await getCustomerOrder(supabase, id)
  if (!result.error && !result.data) notFound()

  if (result.error || !result.data) return <section aria-labelledby="order-title" className="space-y-6">
    <h1 id="order-title" className="text-3xl font-semibold text-white">Order details</h1>
    <div role="alert" className="border border-amber-300/20 bg-amber-300/[0.05] p-5 text-sm text-amber-100">This order could not be loaded. Refresh the page or try again shortly.</div>
  </section>
  const order = result.data
  const physical = order.items.some(i=>i.source==='store')
  const outcome = customerOrderOutcome({status:order.status,payment_status:order.payment_status,expired:isExpiredCheckout(order),physical})
  const [supportShipping,supportRequests]=await Promise.all([physical?getStoreShipment(supabase,order.id):null,physical?getCustomerSupportRequests(supabase,order.id,user.id):null])
  const shipping=process.env.STORE_MANUAL_FULFILMENT_ENABLED==='true'?supportShipping:null
  const supportResult=(await searchParams).support

  return <section aria-labelledby="order-title" className="space-y-8">
    <div>
      <Link href="/account/orders" className="text-sm font-semibold text-amber-300 hover:text-amber-200">← All orders</Link>
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.24em] text-amber-300">Order details</p>
      <h1 id="order-title" className="mt-3 break-words text-3xl font-semibold tracking-tight text-white sm:text-4xl">{orderReference(order.id)}</h1>
      <p className="mt-3 text-sm text-zinc-400">Placed {dateTime(order.created_at)}</p>
      <div className="mt-4 flex flex-wrap gap-2">{isExpiredCheckout(order)
        ? <StatusBadge value="expired" />
        : <><StatusBadge value={order.status} /><StatusBadge value={order.payment_status} /></>}</div>
    </div>

    <section role={outcome.tone==='danger'?'alert':'status'} className={'rounded-lg border p-5 sm:p-6 '+(outcome.tone==='success'?'border-emerald-400/40 bg-emerald-400/10':outcome.tone==='danger'?'border-rose-400/40 bg-rose-400/10':outcome.tone==='warning'?'border-amber-300/40 bg-amber-300/10':'border-white/15 bg-zinc-900/50')}>
      <h2 className="text-xl font-semibold text-white">{outcome.title}</h2>
      <p className="mt-2 text-sm text-zinc-200">{outcome.message}</p>
      {outcome.tone==='warning'&&<OrderStatusRefresh/>}
      {receiptPayments(order).length>0&&<a href={'/api/account/orders/'+order.id+'/receipt'} className="mt-4 inline-flex rounded-md border border-amber-300/50 px-4 py-2 text-sm font-semibold text-amber-200">View / download payment receipt</a>}
    </section>
    <div className="grid gap-6 xl:grid-cols-2">
      <section aria-labelledby="summary-heading" className="border border-white/10 bg-zinc-900/50 p-5 sm:p-6">
        <h2 id="summary-heading" className="text-lg font-semibold text-white">Order summary</h2>
        <dl className="mt-4"><Definition term="Currency">{order.currency}</Definition><Definition term="Subtotal">{money(order.subtotal, order.currency)}</Definition>
          <Definition term="Discount">−{money(order.discount_amount, order.currency)}</Definition><Definition term="Shipping">{money(order.shipping_amount, order.currency)}</Definition>
          <Definition term={physical?'Additional tax':'Tax'}>{money(order.tax_amount, order.currency)}</Definition><Definition term="Total" strong>{money(order.total_amount, order.currency)}</Definition></dl>
      </section>

      <section aria-labelledby="payment-heading" className="border border-white/10 bg-zinc-900/50 p-5 sm:p-6">
        <h2 id="payment-heading" className="text-lg font-semibold text-white">Payment summary</h2>
        {order.payments.length === 0 ? <p className="mt-4 text-sm text-zinc-400">No payment has been recorded for this order.</p> : <div className="mt-4 space-y-6">{order.payments.map((payment, index) => {
          const refunded = Number(payment.refunded_amount) > 0
          const fullRefund = refunded && Number(payment.refunded_amount) >= Number(payment.amount)
          return <dl key={`${payment.provider}-${index}`}>
            <Definition term="Provider">{payment.provider === 'razorpay' ? 'Razorpay' : 'Online payment'}</Definition>
            <Definition term="Status"><StatusBadge value={payment.status} /></Definition>
            <Definition term={payment.paid_at?'Paid amount':'Payment amount'}>{money(payment.amount, payment.currency)}</Definition>
            {payment.paid_at ? <Definition term="Paid">{dateTime(payment.paid_at)}</Definition> : null}
            {refunded ? <><Definition term={fullRefund ? 'Refunded in full' : 'Partially refunded'} strong>{money(payment.refunded_amount, payment.currency)}</Definition>
              {payment.refunded_at ? <Definition term="Refunded">{dateTime(payment.refunded_at)}</Definition> : null}</> : null}
          </dl>
        })}</div>}
      </section>
    </div>

    {physical&&order.shipping_address_line1&&<section className="space-y-3 border border-white/10 bg-zinc-900/50 p-5">
      <h2 className="text-xl font-semibold">Delivery address</h2>
      <address className="not-italic text-sm leading-6 text-zinc-200">
        {order.shipping_name&&<p className="font-semibold">{order.shipping_name}</p>}
        <p>{order.shipping_address_line1}</p>
        {order.shipping_address_line2&&<p>{order.shipping_address_line2}</p>}
        {order.shipping_landmark&&<p>{order.shipping_landmark}</p>}
        <p>{[order.shipping_city,order.shipping_state,order.shipping_postal_code].filter(Boolean).join(', ')}</p>
        {order.shipping_country&&<p>{order.shipping_country}</p>}
        {order.shipping_phone&&<p>{order.shipping_phone}</p>}
      </address>
    </section>}
    {physical&&(shipping?.shipment||(order.status==='confirmed'&&order.payment_status==='paid'))&&<section className="space-y-4 border border-white/10 p-5"><h2 className="text-xl font-semibold">Shipment tracking</h2>{shipping?<StoreShipmentSummary {...shipping}/>:<p className="text-sm text-zinc-400">Awaiting fulfilment. Tracking details will appear when available.</p>}</section>}
    {supportRequests&&<OrderSupportPanel orderId={order.id} requests={supportRequests.requests} error={supportRequests.error} options={eligibleStoreRequests(order,supportShipping?.shipment?.status??null,Boolean(supportShipping&&!supportShipping.error))} result={supportResult}/>}
    <section aria-labelledby="items-heading">
      <h2 id="items-heading" className="text-xl font-semibold text-white">Items</h2>
      <ul className="mt-4 divide-y divide-white/10 border border-white/10 bg-zinc-900/50">{order.items.map((item) => {
        const hasLibraryAccess = item.vault_product_id ? order.activeVaultProductIds.has(item.vault_product_id) : false
        return <li key={item.id} className="grid gap-5 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
          <div className="min-w-0"><h3 className="font-semibold text-white">{item.product_name_snapshot}</h3>
            <p className="mt-1 text-sm text-zinc-400">Quantity {item.quantity} · {money(item.unit_price, order.currency)} each</p>
            <p className="mt-2 text-xs capitalize text-zinc-500">{item.source.replaceAll('_', ' ')}</p>
            {hasLibraryAccess ? <Link href="/account/library" className="mt-4 inline-flex text-sm font-semibold text-amber-300 hover:text-amber-200">View in My Library<span aria-hidden="true">&nbsp;→</span></Link> : null}
          </div><p className="font-semibold tabular-nums text-white sm:text-right">{money(item.total_price, order.currency)}</p>
        </li>
      })}</ul>
    </section>
  </section>
}
