import 'server-only'
import {createHash,type KeyObject} from 'node:crypto'
import {verifyPodQuoteIntent,type SignedPodQuoteIntent}
 from './pod-signed-intent-proof'
import {validateTrustedPodQuoteEvidence,type TrustedPodQuoteEvidence}
 from './pod-restricted-quote-contract'
import type {PodQuoteRestrictedSession} from './pod-restricted-quote-writer'

const ROLE='evo_store_pod_quote_writer'
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/** Internally authenticated proof and SQL session, NEVER client JSON.
 * The future isolated worker must independently verify owner, Printful,
 * tax and price source provenance before invoking this adapter.
 *
 * The adapter has no connection pool, credentials, grants, checkout route
 * or payment/fulfilment authority. Dedicated DB role is not provisioned.
 */
export async function persistSignedPodQuoteAtomically(
 evidence:TrustedPodQuoteEvidence,
 signed:SignedPodQuoteIntent,
 expectedWorkerId:string,
 expectedNonce:string,
 publicKey:KeyObject,
 session:PodQuoteRestrictedSession,
 nowMs=Date.now(),
):Promise<string>{
 if(!validateTrustedPodQuoteEvidence(evidence,nowMs).ok)
  throw new Error('STORE_POD_SIGNED_QUOTE_EVIDENCE_INVALID')
 // Verify Ed25519 evidence, exact worker identity and independently
 // supplied nonce BEFORE starting a DB transaction.
 const claims=verifyPodQuoteIntent(signed,evidence,expectedWorkerId,
  expectedNonce,publicKey,nowMs)
 const proofDigest=createHash('sha256').update(signed.payload,'ascii')
  .update(':').update(signed.signature,'ascii').digest('hex')
 let opened=false
 try{
  await session.query('BEGIN ISOLATION LEVEL SERIALIZABLE')
  opened=true
  const identity=await session.query('SELECT current_user AS principal, session_user AS login')
  if(identity.rows.length!==1||identity.rows[0].principal!==ROLE
   ||identity.rows[0].login!==ROLE)
   throw new Error('STORE_POD_SIGNED_QUOTE_PRINCIPAL_DENIED')
  const header=await session.query(
   'INSERT INTO private.evo_store_pod_quote_snapshots '+
   '(customer_id,idempotency_key,printful_store_id,currency,'+
   'destination_country,destination_digest,subtotal,shipping_total,tax_total,'+
   'provider_shipping_option,provider_quote_observed_at,expires_at) '+
   'VALUES ($1::uuid,$2::uuid,$3::uuid,$4::char(3),'+
   '$5::char(2),$6::text,$7::numeric,$8::numeric,$9::numeric,'+
   '$10::text,$11::timestamptz,$12::timestamptz) RETURNING id',
   [evidence.customerId,evidence.idempotencyKey,evidence.printfulStoreId,
    evidence.currency,evidence.destinationCountry,evidence.destinationDigest,
    evidence.subtotal,evidence.shippingTotal,evidence.taxTotal,
    evidence.providerShippingOption,evidence.providerQuoteObservedAt,evidence.expiresAt],
  )
  if(header.rows.length!==1||typeof header.rows[0].id!=='string'
    ||!UUID.test(header.rows[0].id))
   throw new Error('STORE_POD_SIGNED_QUOTE_HEADER_FAILED')
  const quoteId=header.rows[0].id
  for(let i=0;i<evidence.lines.length;i++){
   const line=evidence.lines[i]
   await session.query(
    'INSERT INTO private.evo_store_pod_quote_lines '+
    '(quote_id,printful_store_id,line_number,product_map_id,product_id,'+
    'variant_id,sync_variant_id,catalog_variant_id,quantity,sku,unit_price) '+
    'VALUES ($1::uuid,$2::uuid,$3::integer,$4::uuid,$5::uuid,'+
    '$6::uuid,$7::text,$8::text,$9::integer,$10::text,$11::numeric)',
    [quoteId,evidence.printfulStoreId,i+1,line.productMapId,line.productId,
     line.variantId,line.syncVariantId,line.catalogVariantId,line.quantity,
     line.sku,line.unitPrice],
   )
  }
  // The ledger references the exact quote/customer/key and enforces
  // worker+nonce uniqueness, quote uniqueness and database-clock freshness.
  await session.query(
   'INSERT INTO private.evo_store_pod_intent_consumptions '+
   '(quote_id,customer_id,idempotency_key,worker_id,nonce,quote_digest,'+
   'proof_digest,proof_issued_at,proof_expires_at) '+
   'VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::text,$6::text,'+
   '$7::text,$8::timestamptz,$9::timestamptz)',
   [quoteId,evidence.customerId,evidence.idempotencyKey,claims.workerId,
    claims.nonce,claims.quoteDigest,proofDigest,
    new Date(claims.iat).toISOString(),new Date(claims.exp).toISOString()],
  )
  await session.query('SET CONSTRAINTS ALL IMMEDIATE')
  await session.query('COMMIT')
  opened=false
  return quoteId
 }catch{
  if(opened){
   try{await session.query('ROLLBACK')}catch{
    // Ambiguous commits/connection failure require external reconciliation.
    // Never automatically retry an uncertain outcome with a new nonce.
   }
  }
  throw new Error('STORE_POD_SIGNED_QUOTE_TRANSACTION_DENIED')
 }
}
