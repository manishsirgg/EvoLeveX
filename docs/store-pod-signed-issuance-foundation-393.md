# Evo Store POD signed-issuance foundation — PR #393

## Starting checkpoint

PR #392 has been merged and all three GitHub workflows passed on its final commit. The synthetic HMAC-gated issuer prototype prevented a restricted login from directly minting arbitrary address capabilities. This PR extracts its database boundary into an **inert production candidate migration**, but deliberately activates nothing.

The linked Supabase project already has `pgcrypto` installed in the `extensions` schema and the PR #387 capability ledger/redemption function installed. No issuer/reader login exists on the production project.

## Contents

The migration creates two **private, RLS-enabled, ungranted** tables: (1) `evo_store_pod_issuer_signing_keys`, initially **empty**, for individually identifiable signing keys, and (2) `evo_store_pod_issuer_authorization_nonces`, enforcing one-time authorization use by unique nonce. It also creates a `SECURITY DEFINER` issuance function with `search_path=''`, requiring actual `session_user=evo_store_pod_lookup_issuer`, fresh issue time, enabled key, correct HMAC-SHA256 over the strict purpose domain plus **key ID, customer UUID, address UUID, canonical cart digest, token SHA-256 digest, nonce, and issue timestamp**, and database-confirmed `public.addresses.user_id` ownership. It inserts nonce and capability within the same transaction, then returns only the new capability UUID. A failed owner check rolls both inserts back.

**No keys are inserted, no roles are created, no EXECUTE/INSERT/SELECT grants are issued to an issuer, and no RLS policies or customer endpoints are created.** By design, this function cannot be invoked by the regular application roles, and even a future role without an enabled key cannot issue a capability. These statements must remain true after any deployment.

## Integration tests

The new PostgreSQL 15/17 disposable integration tests install the original PR #387 schema and this migration, with zero key rows and no issuer function grant. They verify default denial before **disposable-only** insertion of a synthetic HMAC key and restricted issuer EXECUTE grant, then test signature tampering, altered customer/cart/issue time, wrong owner, nonce replay, independent issuer/reader identities, direct-table access denials, and one-use address redemption.

## Important unresolved trust boundaries

This is **not a production-ready signing/key-management service**. A trusted signer must independently verify the Supabase customer session, bind the customer and canonical cart to the exact SQL message, hold the shared secret outside the restricted issuer's visibility, and support audited key rotation/revocation and abuse controls. The signing key is present in the database only so the narrowly owned definer function can verify the signature; privileged DB administrators can access it. Before activation, review function ownership, secret storage, constant-time comparison expectations, nonce TTL cleanup, safe error responses and the precise SQL role grants.

The existing PR #389 staging issuer still performs direct `INSERT ... SELECT` and **does not use this new function yet**; no secure production handoff exists. A further PR must replace that direct insert with the signed function, plus a dedicated signed request builder after remote Supabase Auth verification. Do not deploy a production signing key or grant issuer access until this complete path is separately reviewed and tested.

No checkout, Razorpay charges, Printful fulfilment, reservation bridge, or POD product publication is enabled.

## Deployment procedure

1. Merge only after application, database integration (PG15 **and** PG17), cron, and Vercel required checks pass.
2. Review the migration SQL and installation order, then apply this migration once to the linked Supabase project separately. Vercel deployment alone does not run Supabase SQL.
3. Query the new signing-key table count (must be **0**), verify RLS, no issuer role, and verify `anon`, `authenticated` and `service_role` cannot EXECUTE the function. Do not insert synthetic keys from disposable tests.
4. Leave all worker secrets, routes, payments and fulfilment disabled pending independently reviewed subsequent PRs.
