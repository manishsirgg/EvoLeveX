import 'server-only'
export function storeCustomerPaymentEnabled(){
 return process.env.STORE_CUSTOMER_PAYMENT_ENABLED==='true'
 &&process.env.STORE_LIVE_PROVIDER_BINDING_ENABLED==='true'
 &&process.env.STORE_RAZORPAY_PROVIDER_DISPATCH_ENABLED==='true'
 &&process.env.STORE_V1_INTENT_CLAIM_UI_ENABLED==='true'
 &&process.env.STORE_V1_PAYMENT_PREFLIGHT_UI_ENABLED==='true'
 &&process.env.STORE_V1_FINALIZATION_UI_ENABLED==='true'
 &&process.env.STORE_V1_RESERVATION_UI_ENABLED==='true'
 &&process.env.STORE_RESERVATION_BRIDGE_ENABLED==='true'
 &&process.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_')===true
 &&Boolean(process.env.RAZORPAY_KEY_SECRET)
}
