'use client'

import {ShippingCountrySelect} from './shipping-country-select'
import {shippingCountryName} from '@/lib/shipping-countries'
import Link from 'next/link'
import {StorePurchaseSteps} from './store-purchase-steps'
import {StorePayButton,type StorePaymentOutcome} from './store-pay-button'
import {StorePaymentResult} from './store-payment-outcome'
import type {StoreCartItem} from '@/lib/store-cart'
import {useActionState,useEffect,useRef,useState} from 'react'
import {useRouter} from 'next/navigation'
import {addShippingAddress,updateShippingAddress,type AddressActionResult} from '@/app/account/addresses/actions'
import {DefaultAddressButton} from '@/app/account/addresses/default-address-button'
import {useStoreCart} from './store-cart-provider'
import type {SupportedCurrency} from '@/lib/currency'
import type {ResolvedStoreCartLine,StoreCartSummary} from '@/lib/store-cart-resolver'
import {assessStoreCheckoutReadiness} from '@/lib/store-checkout-readiness'
import {getStoreCheckoutAttemptKey,clearStoreCheckoutAttemptKey} from '@/lib/store-checkout-attempt-key'

type Resolution={lines:ResolvedStoreCartLine[];summary:StoreCartSummary}
type ShippingAddressSummary={id:string;is_default:boolean;full_name:string;phone:string;address_line1:string;address_line2:string|null;landmark:string|null;city:string;state:string;postal_code:string;country:string}
type NonpayableQuote={checkout_id:string;country:string;currency:string;subtotal_tax_inclusive:number|string;included_product_tax:number|string;shipping_before_any_applicable_shipping_tax:number|string;shipping_tax_status:string;quote_payable:false}

const addressInput='mt-1 block w-full rounded-md border border-white/20 bg-zinc-950 p-3 text-sm text-white focus:border-amber-300 focus:outline-none'
function CheckoutAddressForm({address,onSaved,onCancel}:{address?:ShippingAddressSummary;onSaved:(id:string)=>void;onCancel?:()=>void}){
  const [values,setValues]=useState({full_name:address?.full_name??'',phone:address?.phone??'',address_line1:address?.address_line1??'',address_line2:address?.address_line2??'',landmark:address?.landmark??'',city:address?.city??'',state:address?.state??'',postal_code:address?.postal_code??'',country:address?.country??'India'})
  const [state,action,pending]=useActionState(async (previous:AddressActionResult,form:FormData)=>{
    const result=await (address?updateShippingAddress:addShippingAddress)(previous,form)
    if(result.addressId&&result.success)onSaved(result.addressId)
    return result
  },{} as AddressActionResult)
  const fields:{key:keyof typeof values;label:string;max:number;auto?:string;wide?:boolean;optional?:boolean;type?:string}[]=[
    {key:'full_name',label:'Full name',max:120,auto:'name'},
    {key:'phone',label:'Mobile number',max:24,auto:'tel',type:'tel'},
    {key:'address_line1',label:'House number, building and street',max:200,auto:'address-line1',wide:true},
    {key:'address_line2',label:'Locality / apartment (optional)',max:200,auto:'address-line2',wide:true,optional:true},
    {key:'landmark',label:'Landmark (optional)',max:120,wide:true,optional:true},
    {key:'city',label:'City',max:100,auto:'address-level2'},
    {key:'state',label:'State',max:100,auto:'address-level1'},
    {key:'postal_code',label:'PIN / postal code',max:20,auto:'postal-code'},
    {key:'country',label:'Country',max:80,auto:'country-name'},
  ]
  return <form action={action} className="rounded-lg border border-amber-300/25 p-4 sm:p-5">
    <h3 className="mb-4 font-semibold">{address?'Edit delivery address':'Add delivery address'}</h3>
    {address&&<input type="hidden" name="address_id" value={address.id}/>}
    <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
      {fields.map(f=><label key={f.key} className={'text-sm text-zinc-300 '+(f.wide?'sm:col-span-2':'')}>{f.label}{!f.optional?' *':''}
        {f.key==='country'?<ShippingCountrySelect className={addressInput} value={values.country} onChange={country=>setValues(v=>({...v,country}))}/>:<input className={addressInput} name={f.key} type={f.type??'text'} required={!f.optional} maxLength={f.max} autoComplete={f.auto} value={values[f.key]} onChange={e=>setValues(v=>({...v,[f.key]:e.target.value}))}/>}
      </label>)}
      {state.error&&<p role="alert" className="text-sm text-rose-300 sm:col-span-2">{state.error}</p>}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button type="submit" className="button-primary px-5 py-3">{pending?'Saving…':'Save address & continue'}</button>
        {onCancel&&<button type="button" className="button-secondary px-4 py-3" onClick={onCancel}>Cancel</button>}
      </div>
    </fieldset>
  </form>
}

export function StoreCheckoutReview({currency,reservationEnabled,finalizationEnabled,paymentPreflightEnabled,intentClaimEnabled,customerPaymentEnabled=false,addresses,addressLoadFailed,isSignedIn}:{currency:SupportedCurrency;reservationEnabled:boolean;finalizationEnabled:boolean;paymentPreflightEnabled:boolean;intentClaimEnabled:boolean;customerPaymentEnabled?:boolean;addresses:ShippingAddressSummary[];addressLoadFailed:boolean;isSignedIn:boolean}) {
  const {items,isHydrated,clearPurchasedItems}=useStoreCart()
  const router=useRouter()
  const [paymentOutcome,setPaymentOutcome]=useState<StorePaymentOutcome|null>(null)
  const purchasedItems=useRef<StoreCartItem[]>([])
  const [addressId,setAddressId]=useState('')
  const [addressEditor,setAddressEditor]=useState<'add'|string|null>(null)
  const [addressNotice,setAddressNotice]=useState('')
  const [submitting,setSubmitting]=useState(false)
  const [reservationMessage,setReservationMessage]=useState('')
  const [reservationResult,setReservationResult]=useState<'idle'|'created'|'failed'>('idle')
  const [quotePreview,setQuotePreview]=useState<NonpayableQuote|null>(null)
  const [quoteError,setQuoteError]=useState(false)
  const [reviewingQuote,setReviewingQuote]=useState(false)
  const [checkoutId,setCheckoutId]=useState<string|null>(null)
  const [finalizing,setFinalizing]=useState(false)
  const [finalOrder,setFinalOrder]=useState<{order_id:string;currency:string;amount:string}|null>(null)
  const [finalError,setFinalError]=useState(false)
  const [preflightStatus,setPreflightStatus]=useState<'idle'|'checking'|'reviewed'|'unavailable'>('idle')
  const [claimStatus,setClaimStatus]=useState<'idle'|'claiming'|'reserved'|'unavailable'>('idle')
  const claimAttempt=useRef<{orderId:string;key:string}|null>(null)
  // Retain the same idempotency key across ambiguous network failures while this checkout is mounted.
  const reservationAttempt=useRef<{fingerprint:string;key:string}|null>(null)
  const [quote,setQuote]=useState<Resolution|null>(null)
  const [error,setError]=useState('')
  const [revision,setRevision]=useState(0)
  const serialized=JSON.stringify(items)
  useEffect(()=>{
    if(!isHydrated)return
    const controller=new AbortController()
    queueMicrotask(()=>{setQuote(null);setError('')})
    if(!items.length)return
    void fetch('/api/store/cart/resolve',{method:'POST',cache:'no-store',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({items}),
      signal:controller.signal}).then(async r=>{
      if(!r.ok)throw new Error('unavailable')
      return await r.json() as Resolution
    }).then(setQuote).catch(e=>{
      if(!(e instanceof DOMException&&e.name==='AbortError'))setError('Unable to revalidate your cart. No order was created.')
    })
    return ()=>controller.abort()
  // Derived from the entire item payload so changing quantities revalidates.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[isHydrated,serialized,currency,revision])
  const readiness=quote?assessStoreCheckoutReadiness(quote.lines,quote.summary):null
  const selectedAddress=(addresses.some(a=>a.id===addressId)?addressId:addressId?'':addresses.find(a=>a.is_default)?.id || addresses[0]?.id || '')
  const addressAwaitingRefresh=!!addressId&&!addresses.some(a=>a.id===addressId)
  // Explicit selection must not silently fall back to a different delivery address.
  const selectedAddressDetails=addresses.find(a=>a.id===selectedAddress)
  const addressLocked=submitting||reservationResult==='created'
  const showAddressForm=!addressLoadFailed&&!addressLocked&&isSignedIn&&!addressAwaitingRefresh&&(addressEditor!==null||addresses.length===0)
  function addressSaved(id:string){
    setAddressId(id)
    setAddressEditor(null)
    setAddressNotice('Delivery address saved and selected.')
    router.refresh()
  }
  async function reserveOrder(){
    if(!reservationEnabled||(!readiness?.readyForOrderAttempt&&!quoteError)||!selectedAddressDetails||addressLoadFailed||showAddressForm||!isSignedIn||submitting||(reservationResult==='created'&&!quoteError))return
    const fingerprint=JSON.stringify({items,address_id:selectedAddress,currency})
    if(reservationAttempt.current?.fingerprint!==fingerprint){
      reservationAttempt.current={fingerprint,key:getStoreCheckoutAttemptKey('reservation',fingerprint)}
    }
    let idempotencyKey=reservationAttempt.current.key
    purchasedItems.current=items.map(item=>({...item}))
    setSubmitting(true)
    setReservationMessage('')
    setReservationResult('idle')
    setQuoteError(false)
    setQuotePreview(null)
    setCheckoutId(null)
    setFinalOrder(null)
    setPreflightStatus('idle')
    setClaimStatus('idle')
    claimAttempt.current=null
    try{
      const submitReservation=()=>fetch('/api/store/checkout/reserve',{
        method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({items,address_id:selectedAddress,idempotency_key:idempotencyKey}),
      })
      let response=await submitReservation()
      if(!response.ok){const failure=await response.json().catch(()=>null);if(typeof failure?.error==='string')setReservationMessage(failure.error);setReservationResult('failed');return}
      let payload:unknown=await response.json()
      const previous=payload&&typeof payload==='object'&&'reservation' in payload?payload.reservation:null
      // Rotate only after the server confirms an ended, unfinalized hold. Never rotate an ambiguous payment attempt.
      if(previous&&typeof previous==='object'&&'status' in previous&&'grand_total' in previous&&previous.grand_total===null&&(
        previous.status==='expired'||previous.status==='released')){
        idempotencyKey=getStoreCheckoutAttemptKey('reservation',fingerprint,true)
        reservationAttempt.current={fingerprint,key:idempotencyKey}
        response=await submitReservation()
        if(!response.ok){const failure=await response.json().catch(()=>null);if(typeof failure?.error==='string')setReservationMessage(failure.error);setReservationResult('failed');return}
        payload=await response.json()
      }
      if(!payload||typeof payload!=='object'||!('reservation' in payload)||!payload.reservation){
        setReservationResult('failed');return
      }
      const reservation=(payload as {reservation:unknown}).reservation
      const id=reservation&&typeof reservation==='object'&&'id' in reservation
        &&typeof reservation.id==='string'?reservation.id:null
      if(!id){setReservationResult('failed');return}
      setCheckoutId(id)
      setReservationResult('created')
      setQuotePreview(null)
      await reviewQuote(id)
    }catch{setReservationResult('failed')}
    finally{setSubmitting(false)}
  }
  async function reviewQuote(id:string){
    if(reviewingQuote)return
    setReviewingQuote(true)
    setQuoteError(false)
    try{
      const response=await fetch('/api/store/checkout/quote',{
        method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({checkout_id:id}),
      })
      const result:unknown=await response.json()
      if(response.ok&&result&&typeof result==='object'&&'quote' in result){
        const q=(result as {quote:NonpayableQuote}).quote
        if(q&&q.quote_payable===false&&q.checkout_id===id){
          setQuotePreview(q)
          if(customerPaymentEnabled)await finalizeOrder(id,q)
          return
        }
      }
      setQuoteError(true)
    }catch{setQuoteError(true)}finally{setReviewingQuote(false)}
  }
  async function finalizeOrder(id=checkoutId,preview=quotePreview){
    if(!reservationEnabled||!finalizationEnabled||!id||!preview||preview.checkout_id!==id||finalizing||finalOrder)return
    setFinalizing(true)
    setFinalError(false)
    try{
      const response=await fetch('/api/store/checkout/finalize',{
        method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({checkout_id:id}),
      })
      if(!response.ok){setFinalError(true);return}
      const result:unknown=await response.json()
      if(!result||typeof result!=='object'||!('order' in result)){setFinalError(true);return}
      const o=(result as {order:unknown}).order
      if(!o||typeof o!=='object'||!('order_id' in o)||!('amount' in o)||!('currency' in o)
        ||!('payment_enabled' in o)||o.payment_enabled!==false
        ||typeof o.order_id!=='string'||typeof o.currency!=='string'||typeof o.amount!=='string'){
        setFinalError(true);return
      }
      const order={order_id:o.order_id,currency:o.currency,amount:o.amount}
      setFinalOrder(order)
      setPreflightStatus('idle')
      setClaimStatus('idle')
      if(customerPaymentEnabled)await checkPaymentReadiness(order)
    }catch{setFinalError(true)}
    finally{setFinalizing(false)}
  }
  async function checkPaymentReadiness(order=finalOrder){
    if(!paymentPreflightEnabled||!order||preflightStatus==='checking')return
    setPreflightStatus('checking')
    try{
      const response=await fetch('/api/store/checkout/payment-preflight',{
        method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({order_id:order.order_id}),
      })
      if(!response.ok){setPreflightStatus('unavailable');return}
      const result:unknown=await response.json()
      if(!result||typeof result!=='object'||!('preflight' in result)){setPreflightStatus('unavailable');return}
      const p=(result as {preflight:unknown}).preflight
      if(!p||typeof p!=='object'||!('order_id' in p)||!('amount' in p)
        ||!('currency' in p)||!('payment_ready' in p)
        ||!('requires_provider_capability_check' in p)
        ||p.order_id!==order.order_id||p.amount!==order.amount
        ||p.currency!==order.currency||p.payment_ready!==false
        ||p.requires_provider_capability_check!==true){
        setPreflightStatus('unavailable');return
      }
      setPreflightStatus('reviewed')
      if(customerPaymentEnabled)await claimPaymentIntent(order,true)
    }catch{setPreflightStatus('unavailable')}
  }
  async function claimPaymentIntent(order=finalOrder,reviewed=preflightStatus==='reviewed'){
    if(!intentClaimEnabled||!order||!reviewed
      ||claimStatus==='claiming'||claimStatus==='reserved')return
    if(claimAttempt.current?.orderId!==order.order_id)
      claimAttempt.current={orderId:order.order_id,key:getStoreCheckoutAttemptKey('intent',order.order_id)}
    setClaimStatus('claiming')
    try{
      const response=await fetch('/api/store/checkout/claim-intent',{
        method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({order_id:order.order_id,idempotency_key:claimAttempt.current.key}),
      })
      if(!response.ok){setClaimStatus('unavailable');return}
      const result:unknown=await response.json()
      if(!result||typeof result!=='object'||!('intent' in result)){setClaimStatus('unavailable');return}
      const p=(result as {intent:unknown}).intent
      if(!p||typeof p!=='object'||!('order_id' in p)||!('amount' in p)
        ||!('currency' in p)||!('provider_order_created' in p)||!('payment_ready' in p)
        ||p.order_id!==order.order_id||p.amount!==order.amount
        ||p.currency!==order.currency||p.provider_order_created!==false||p.payment_ready!==false){
        setClaimStatus('unavailable');return
      }
      setClaimStatus('reserved')
    }catch{setClaimStatus('unavailable')}
  }
  function paymentFinished(outcome:StorePaymentOutcome){
    if(!finalOrder)return
    if(outcome==='paid'){
      clearPurchasedItems(purchasedItems.current)
      if(reservationAttempt.current)clearStoreCheckoutAttemptKey('reservation',reservationAttempt.current.fingerprint)
      clearStoreCheckoutAttemptKey('intent',finalOrder.order_id)
    }
    setPaymentOutcome(outcome)
  }
  if(paymentOutcome&&finalOrder)return <StorePaymentResult outcome={paymentOutcome} order={finalOrder}/>
  return <main className="evo-purchase evo-checkout-page">
    <header className="store-cart-heading"><p className="section-index">Evo Store · Checkout</p><h1>Checkout</h1><p>{customerPaymentEnabled&&reservationEnabled?'Review your delivery details and final total before paying.':reservationEnabled?'Review your delivery details. Payment is currently unavailable.':'Checkout is currently unavailable. You can still review your items.'}</p></header>
    <StorePurchaseSteps current={finalOrder?'payment':'delivery'} />
    <div className="evo-checkout-layout"><div className="evo-checkout-main">
    {!isHydrated?<p>Loading your cart…</p>:!items.length?<section className="evo-checkout-panel"><p>Your cart is empty. <Link href="/store" className="text-amber-300">Continue shopping</Link></p></section>:<>
      {error&&<p role="alert" className="text-rose-300">{error}</p>}
      {!quote&&!error&&<p role="status">Verifying prices and availability…</p>}
      <button type="button" className="evo-purchase-text-action" onClick={()=>setRevision(v=>v+1)}>Refresh current prices</button>
    </>}
    {isHydrated&&items.length>0&&<section className="evo-checkout-panel space-y-4" aria-labelledby="checkout-delivery-heading">
      <h2 id="checkout-delivery-heading" className="text-lg font-semibold">Delivery address</h2>
      {!isSignedIn?<div><p className="text-sm text-zinc-300">Sign in to save and select a delivery address.</p><Link href="/auth/login?next=%2Fstore%2Fcheckout" className="button-primary mt-3 inline-block px-4 py-3">Sign in to continue</Link></div>
      :addressLoadFailed?<div><p role="alert" className="text-rose-300">Unable to load saved addresses.</p><button type="button" className="button-secondary mt-3 px-4 py-2" onClick={()=>router.refresh()}>Retry loading addresses</button></div>
      :<>
        {addresses.length>0&&<fieldset disabled={addressLocked||showAddressForm} className="space-y-3">
          <legend className="mb-2 text-sm text-zinc-400">Choose where your order should be delivered.</legend>
          {addresses.map(address=><div key={address.id} className={'rounded-lg border p-4 '+(selectedAddress===address.id?'border-amber-300/70 bg-amber-300/5':'border-white/10 bg-zinc-900/40')}>
            <label className="flex cursor-pointer gap-3">
              <input type="radio" name="delivery-address" className="mt-1 accent-amber-300" checked={selectedAddress===address.id} onChange={()=>{setAddressId(address.id);setAddressNotice('')}}/>
              <span className="min-w-0 space-y-1 text-sm text-zinc-300">
                <span className="block font-semibold text-white">{address.full_name}{address.is_default&&<span className="ml-2 text-xs text-amber-300">Default</span>}</span>
                <span className="block">{address.address_line1}{address.address_line2?', '+address.address_line2:''}</span>
                {address.landmark&&<span className="block">{address.landmark}</span>}
                <span className="block">{address.city}, {address.state} {address.postal_code} · {shippingCountryName(address.country)}</span>
                <span className="block">{address.phone}</span>
              </span>
            </label>
            {!addressLocked&&!showAddressForm&&<div className="ml-6 flex flex-wrap items-baseline gap-x-4">
              <button type="button" className="mt-3 text-sm font-semibold text-amber-300" onClick={()=>{setAddressEditor(address.id);setAddressNotice('')}}>Edit address</button>
              {!address.is_default&&<DefaultAddressButton addressId={address.id}/>}
            </div>}
          </div>)}
        </fieldset>}
        {!addressLocked&&!showAddressForm&&<button type="button" className="button-secondary w-full px-4 py-3" onClick={()=>{setAddressEditor('add');setAddressNotice('')}}>+ Add another delivery address</button>}
        {showAddressForm&&<CheckoutAddressForm key={addressEditor??'new'} address={addresses.find(a=>a.id===addressEditor)} onSaved={addressSaved} onCancel={addresses.length?()=>setAddressEditor(null):undefined}/>}
        {addressAwaitingRefresh&&<p role="status">Refreshing saved addresses… <button type="button" onClick={()=>router.refresh()} className="text-amber-300">Retry</button> <button type="button" onClick={()=>setAddressId('')} className="text-amber-300">Choose another address</button></p>}
        {selectedAddressDetails&&!showAddressForm&&<p className="text-sm text-zinc-300">Deliver to {selectedAddressDetails.full_name}</p>}
        {!addressLocked&&<Link href="/account/addresses" className="text-xs text-zinc-400">Manage saved addresses</Link>}
        {addressNotice&&<p role="status" className="text-sm text-emerald-300">{addressNotice}</p>}
      </>}
      {!reservationEnabled&&<p className="text-xs text-amber-200">Checkout reservations and payment remain unavailable. You can still save delivery details.</p>}
    </section>}
    {reservationEnabled&&isHydrated&&items.length>0&&isSignedIn&&<section className="evo-checkout-panel space-y-3">
      <h2 className="text-lg font-semibold">Delivery & charges</h2>
      
      {reservationResult==='failed'&&<p role="alert" className="rounded-lg border border-rose-400/40 bg-rose-500/10 p-4 text-rose-100">{reservationMessage||'We could not prepare your order. Check your cart and delivery details, then try again.'}</p>}
      {quotePreview&&!finalOrder&&<div role="status" className="space-y-2 border border-amber-300/30 p-4">
        <h3 className="font-semibold">Delivery charge breakdown</h3>
        <p>Destination: {quotePreview.country} · Currency: {quotePreview.currency}</p>
        <p>Product subtotal (includes product tax): {String(quotePreview.subtotal_tax_inclusive)}</p>
        <p>Included product tax: {String(quotePreview.included_product_tax)}</p>
        {Number(quotePreview.shipping_before_any_applicable_shipping_tax)===0?<p>Delivery included in the listed price.</p>:<p>Shipping before applicable shipping tax: {String(quotePreview.shipping_before_any_applicable_shipping_tax)}</p>}
        <p>Shipping tax and final total will be confirmed before payment.</p>
      </div>}
      {(submitting||reviewingQuote||finalizing||preflightStatus==='checking'||claimStatus==='claiming')&&<p role="status">Preparing your secure checkout…</p>}
      {quoteError&&reservationResult==='created'&&<p role="alert" className="rounded-lg border border-rose-400/40 bg-rose-500/10 p-4 text-rose-100">Delivery charges could not be calculated. Please retry before proceeding to payment.</p>}
      {quoteError&&checkoutId&&<button type="button" className="button-secondary px-4 py-3" disabled={submitting||reviewingQuote} onClick={()=>void reserveOrder()}>Retry delivery charges</button>}
      {finalizationEnabled&&quotePreview&&checkoutId&&!finalOrder&&(!customerPaymentEnabled||finalError)&&<button type="button" className="button-primary px-4 py-3" disabled={finalizing||submitting||reviewingQuote} onClick={()=>void finalizeOrder()}>{finalizing?'Finalizing…':'Confirm order total'}</button>}
      {finalError&&<p role="alert" className="rounded-lg border border-rose-400/40 bg-rose-500/10 p-4 text-rose-100">Final order charges are unavailable or have changed. No payment was initiated.</p>}
      {intentClaimEnabled&&finalOrder&&preflightStatus==='reviewed'&&(!customerPaymentEnabled||claimStatus==='unavailable')&&<div className="space-y-2">
        <button type="button" className="button-secondary px-4 py-3" disabled={submitting||reviewingQuote||finalizing||claimStatus==='claiming'||claimStatus==='reserved'} onClick={()=>void claimPaymentIntent()}>{claimStatus==='claiming'?'Reserving intent…':'Retry payment preparation'}</button>
        {claimStatus==='reserved'&&<p role="status">Internal intent reserved.</p>}
        {claimStatus==='unavailable'&&<p role="alert" className="rounded-lg border border-rose-400/40 bg-rose-500/10 p-4 text-rose-100">Payment could not be prepared. No charge was attempted.</p>}
      </div>}
      {paymentPreflightEnabled&&finalOrder&&(!customerPaymentEnabled||preflightStatus==='unavailable')&&<div className="space-y-2">
        <button type="button" className="button-secondary px-4 py-3" disabled={submitting||reviewingQuote||finalizing||preflightStatus==='checking'} onClick={()=>void checkPaymentReadiness()}>{preflightStatus==='checking'?'Checking…':'Retry payment preparation'}</button>
        {preflightStatus==='reviewed'&&<p role="status">Order passed database preflight.</p>}
        {preflightStatus==='unavailable'&&<p role="alert" className="rounded-lg border border-rose-400/40 bg-rose-500/10 p-4 text-rose-100">Payment could not be prepared. No charge was attempted.</p>}
      </div>}
      {finalOrder&&<div role="status" className="space-y-2 border border-amber-300/30 p-4">
        <h3 className="font-semibold">Final order total</h3>
        
        <p>Final amount: {finalOrder.currency} {finalOrder.amount}</p>
        {quotePreview&&<p className="text-sm text-zinc-400">Included product tax: {quotePreview.currency} {String(quotePreview.included_product_tax)}</p>}
      </div>}
      {reservationResult!=='created'&&<button type="button" className="button-primary px-4 py-3" disabled={!readiness?.readyForOrderAttempt||!selectedAddressDetails||addressLoadFailed||showAddressForm||submitting} onClick={()=>void reserveOrder()}>{submitting?'Preparing order…':'Continue to payment'}</button>}
    </section>}
    <section className="evo-checkout-panel space-y-3"><h2 className="text-lg font-semibold">Payment</h2><p className="text-sm text-zinc-400">Review the final total before authorizing payment.</p><div className="flex flex-wrap gap-3"><Link className="button-secondary px-4 py-3" href="/store/cart">Back to cart</Link>
      {customerPaymentEnabled&&finalOrder&&claimStatus==='reserved'?<StorePayButton key={finalOrder.order_id} order={finalOrder} onOutcome={paymentFinished}/>:<button type="button" disabled className="button-primary px-4 py-3 opacity-40">{customerPaymentEnabled?'Prepare order first':'Payment currently unavailable'}</button>}</div>
    </section></div><aside className="evo-checkout-aside">      {quote&&<section className="evo-checkout-summary" aria-label="Order summary">
        <h2 className="text-xl font-semibold">Order summary</h2>
        {quote.lines.map(line=><div key={line.variantId} className="flex justify-between gap-4 border-b border-white/10 py-3">
          <div className="flex min-w-0 gap-3">{line.image&&<div className="evo-checkout-thumb">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={line.image.url} alt={line.image.alt}/></div>}<div><p>{line.product?.name??'Unavailable item'}</p><p className="text-sm text-zinc-400">Quantity {line.quantity} · {[line.size,line.color].filter(Boolean).join(' / ')}</p><p className="text-xs text-zinc-400">{line.availability.replaceAll('_',' ')}</p></div></div>
          <span>{line.lineTotal?.formatted??'Not available'}</span>
        </div>)}
        <p className="font-semibold">Items subtotal: {quote.summary.subtotal.formatted}</p>
        <p className="text-sm text-zinc-400">Currency: {quote.summary.currency}. Shipping and applicable taxes are calculated before payment.</p>
        {readiness&&!readiness.readyForOrderAttempt&&<p role="alert" className="text-amber-300">Some items are not eligible for checkout. Please review your cart.</p>}
        {readiness?.readyForOrderAttempt&&!reservationEnabled&&<p className="text-amber-300">Checkout is currently unavailable.</p>}
      {quotePreview&&<div className="border-t border-white/10 pt-3">{Number(quotePreview.shipping_before_any_applicable_shipping_tax)===0?<p>Shipping included</p>:<p>Shipping: {quotePreview.currency} {String(quotePreview.shipping_before_any_applicable_shipping_tax)}</p>}</div>}
        {finalOrder&&<div className="evo-checkout-final"><span>Final total</span><strong>{finalOrder.currency} {finalOrder.amount}</strong></div>}
      </section>}

      {!quote&&<section className="evo-checkout-summary"><h2 className="text-xl font-semibold">Order summary</h2><p className="text-sm text-zinc-400">Your verified totals will appear here.</p></section>}
    </aside></div>
  </main>
}
