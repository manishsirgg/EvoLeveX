# Isolated trusted POD address capability issuer — PR #389

PR #388 is merged, and its Application Validation and Store Expiry Cron workflows passed. The POD reader now consumes a database-backed, single-use customer address capability, but no issuer or production reader role has been provisioned.

This PR adds a **disconnected, server-only issuance adapter**. It accepts a `VerifiedPodCustomerContext` produced by a future independent customer-session verifier, the canonical cart/address request, an externally supplied Ed25519 private key, and a **separately authenticated** SQL session. The adapter checks the claimed authenticated customer matches the lookup customer, validates the cart and address IDs, requires `current_user=session_user=evo_store_pod_lookup_issuer`, generates a fresh 32-byte random bearer token and independent 24-byte nonce, signs the exact lookup intent (40-second proof life), then inserts only SHA-256(token) in the private capability table, using `INSERT ... SELECT FROM public.addresses WHERE id=$address AND user_id=$authenticatedCustomer`. The private database table supplies the 45-second server-clock expiry. A zero-row owner-filtered INSERT fails closed.

The returned token, proof and nonce must remain in the isolated worker memory and be passed directly to the signed reader gate. They must **never** appear in a browser response, logs, analytics, query string or untrusted provider webhook. Only token hash and the canonical cart digest are persisted.

## Unresolved authorities and deployment gates

The **type** `VerifiedPodCustomerContext` is not proof of authentication. This adapter cannot independently validate Supabase Auth or establish that a caller is authorized; the upstream session verifier must be implemented and tested before invoking it. Similarly, the issuer SQL role does **not** exist and is not granted access by this PR. The future design must use distinct database login sessions and narrowly constrained issuer privileges, with row ownership enforced at issuance and redemption.

The existing redemption SQL (PR #387) checks address ownership a second time, performs single-use consumption and reveals only country/state/postal code/city. The issuer's signature does not prove Printful shipping/tax correctness or authorize a POD quote, payment, product publication or fulfilment.

No database migrations, roles, credentials, grants, RLS policies, public API routes, payment processors, Printful orders or environment configuration are added. Existing POD quotes remain **non-payable** and **non-fulfillable**.

## Next phase

Design an independently authenticated customer session issuer and test actual issuer/reader role grants against disposable PostgreSQL, including rejection of cross-customer issuance, expired lookups, replay and unintended table reads. Do not provision production privileges before those tests.
