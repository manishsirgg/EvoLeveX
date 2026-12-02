# POD independent signing authority — authenticated policy (PR #395)

PR #394 was merged on its final commit, and both Application Validation and Store Expiry Cron Integration passed. The existing restricted issuer now requires a signed-authorization callback and calls only `private.issue_evo_store_pod_address_authorized`; direct capability INSERT has been removed. Production signing-key table remains unprovisioned (zero rows), and production issuer/reader logins are absent.

## Scope

The new `authorizePodIssuanceWithFreshCustomerAuth` policy is intended to run **inside a genuinely independent signer trust boundary**, not inside the restricted SQL issuer. It receives a canonical lookup request, a separately acquired customer access token and an issuance tuple. It first rejects malformed tuples and issue times outside the SQL verifier's 20-second past / 5-second future window. It recomputes the SHA-256 lookup digest from the actual customer/address/currency/cart, checks customer ID and address ID against the supplied tuple, and **independently calls Supabase `auth.getUser(accessToken)`** to verify that the authenticated user UUID matches the tuple. Only then does it compute a purpose-separated HMAC-SHA256 using a signer-owned 32-byte key and identified key ID. Every ordinary failure is reported with a constant application error name instead of returning Supabase's sensitive error details.

The `pod-isolated-signer-entrypoint.ts` export is server-only and intentionally disconnected. It does not obtain tokens, database connections, secrets, or internet access by itself. Tests exercise successful signing with the canonical SQL message and rejected wrong user, missing/failed Auth, modified address/cart/currency, malformed token hash or nonce, stale/future timestamps, wrong signing key length/ID, and failures before any remote Auth call.

## Security constraints

- **This does not establish service isolation by itself.** A TypeScript import or dependency-injection callback is not an authenticated transport. Never instantiate this policy using key material inside the SQL issuer process or a customer-accessible web handler.
- The real signer must independently retrieve/verify the customer's access token over authenticated internal transport, hold key material outside issuer permissions, implement key rotation and revocation, enforce request deduplication and rate limits, audit without raw tokens, and avoid cross-tenant request confusion.
- The issuer callback in PR #394 still accepts only the tuple, not a securely authenticated signer request envelope. A further increment must define the credential-free issuer-to-signer transport contract, bind the specific Supabase user token/request, and test this in an isolated process. **Do not wire an unauthenticated callback into production.**
- The HMAC key must match a separately configured enabled key in the private PR #393 database ledger. There are currently **zero** such keys. Never place the signing secret into `NEXT_PUBLIC_*` variables or the browser.
- No SQL role/grant migration, production credentials, new public route, actual signer deployment, checkout, Razorpay payment, Printful fulfilment or product publication is part of this PR.

The next phase is a mutually authenticated internal signer request/response contract plus replay and token-handling tests. Production permissions remain disabled until that channel and the complete end-to-end authorization chain have independent security review.
