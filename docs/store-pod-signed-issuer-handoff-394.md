# Staged signed issuer-to-SQL handoff — PR #394

PR #393 is merged and all three GitHub workflows passed. Its private Supabase migration has been installed and checked live: signing-key table and nonce ledger exist with RLS enabled, the signing-key table has **zero rows**, the production issuer role is absent, and anon/authenticated/service_role cannot execute issuance. The application remains non-payable and non-fulfillable.

## Change

The PR #389 disconnected issuer previously made an `INSERT ... SELECT` directly into `private.evo_store_pod_address_lookup_capabilities`, relying on a future issuer role having direct INSERT privileges. That mechanism must not be used for live issuance.

The staging issuer **no longer performs any direct INSERT into that table**. After strict input checks, a dedicated PostgreSQL `current_user=session_user=evo_store_pod_lookup_issuer` login check, 32-byte random token generation, 16-byte issuance nonce generation and signing the existing Ed25519 customer-lookup proof, it hashes the token and constructs a domain-separated signed issuance tuple: `keyId|customerId|addressId|lookupDigest|tokenDigest|nonce|issuedAtSeconds`. An **independent, injected** signing callback must return a key ID and 32-byte HMAC signature, after which the restricted issuer calls only `private.issue_evo_store_pod_address_authorized`. The database checks the HMAC, key status, freshness, nonce uniqueness and actual address ownership, and inserts the capability.

A pure canonical-message helper and HMAC utility are provided for an *independently isolated signer*; the issuer imports only the canonical tuple/authorization-shape checks and **never imports or receives the HMAC secret**. The already existing `authenticateAndIssuePodAddressCapability` continues to call the network-backed Supabase `auth.getUser` verification before invoking the issuer.

## Critical remaining gaps

**This does not provide a production signer.** The injected callback must be implemented in a genuinely separate service/process/permission boundary that independently verifies the authenticated customer and exact request; an arbitrary callback that signs the tuple without authentication collapses the security model. The Ed25519 key and HMAC signing key remain unprovisioned, with no new production role, EXECUTE grant or environment secret. No HTTP request handling or secure cross-service token exchange is included. In particular, the HMAC helper is **not** proof of who may call it.

The restricted issuer receives a signed approval but still must not be able to read its underlying HMAC key. SQL privileges are intentionally ungranted. The nonce is a database issuance nonce; the Ed25519 lookup nonce shares the value but proof and database consumption remain independent checks.

The PR only changes disconnected TypeScript and tests. No new Supabase migration, production privileges, signup/auth routing, payment, checkout, product publication or Printful order fulfillment is activated.

## Next gate

Implement and independently test the signing authority with trusted Supabase Auth validation, strict purpose/audience separation, authenticated internal transport, key rotation/revocation and end-to-end disposable PostgreSQL integration. Only then review provisioning of production issuer and reader logins.
