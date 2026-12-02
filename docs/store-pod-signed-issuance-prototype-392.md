# POD signed issuance authority — disposable security prototype (PR #392)

## Verified starting point

PR #391 is merged and Application Validation, Database Integration (PG15/17), and Store Expiry Cron Integration all passed. That test exposed a remaining trust gap: an issuer login with raw INSERT permissions on the private capability ledger can mint an authorization for arbitrary customer/address pairs, even when the normal application uses an owner-filtered INSERT.

## What this PR tests

This PR adds **test-only** SQL under `tests/database/fixtures/`, exercised using separate, restricted, real PostgreSQL LOGIN sessions against disposable PG15 and PG17:

- The issuer has **NO direct INSERT** on capability records, **NO direct SELECT** on customer addresses, **NO access to the signing key**, and **only EXECUTE** on a narrow SECURITY DEFINER issuance function.
- That function requires an exact `session_user` match, a separately generated HMAC-SHA256 authorization for a canonical customer/address/cart/token-hash/nonce/issue-time tuple, a bounded issue-time window, and the actual saved-address owner match.
- The HMAC key is present **only in synthetic test data**, is unavailable to the issuer, and is never returned.
- An issuance nonce and capability record are inserted in the **same transaction**; wrong owner, invalid signature, or reused authorization cannot leave a usable capability.
- The reader still uses the existing single-use redemption function and cannot impersonate the issuer or directly inspect addresses.
- Negative tests cover forged HMAC, changed customer/cart/issue time, foreign-address issuance, direct table access, role switching, signature replay and redemption replay.

The test fixture installs `pgcrypto` into its disposable `extensions` schema for HMAC; it is not a production extension migration. HMAC verification is scoped to this prototype, not automatically wired to the PR #390 Supabase Auth verifier.

## Why this is still NOT production-ready

The key trust problem is **who may sign authorization tuples**. A real signing service must verify Supabase Auth `getUser(accessToken)` independently, bind the exact customer/address/cart and hold a signing secret that the PostgreSQL issuer login cannot read. That secret must be provisioned, rotated, auditable and isolated from all customer-facing code. A restricted issuer cannot be trusted solely on a database username or a typed `VerifiedPodCustomerContext`.

The SECURITY DEFINER implementation is test-only and needs an independent security review, durable key management, explicit production migration/grant design, error and abuse monitoring, and full end-to-end authenticated signing-to-database tests. **Do not copy the SQL fixture to production**, or populate its synthetic key in a live system.

This PR makes no production schema changes, SQL grants, role provisioning, key installation, Next.js routes, checkout, payment/charge or Printful order requests. POD quotes remain non-payable and non-fulfillable.

## Next sequence

If the tests pass, the next increment should extract a reviewed, **ungranted and unkeyed** production migration from this prototype, then create an isolated server-only signed-authorization adapter that binds the real Supabase Auth verifier to that exact canonical tuple. Only later provision the required secrets and roles after independent verification of the full handoff.
