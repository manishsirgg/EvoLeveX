# Disposable POD issuer-to-reader authenticated capability handoff — PR #391

PR #390 has been merged with passing Application Validation and Store Expiry Cron workflows. It added remote Supabase `auth.getUser(accessToken)` customer verification before the staged issuer. **This PR does not create an endpoint or any new production permission.**

The new integration test resets the pinned, disposable PostgreSQL instance and installs the already reviewed PR #387 address capability migration and synthetic user/address fixtures. It creates two separate non-superuser, non-BYPASSRLS **actual LOGIN sessions**: `evo_store_pod_lookup_issuer` and `evo_store_pod_quote_reader`. It proves that:

- They have distinct `current_user` and `session_user` values and cannot impersonate each other with `SET ROLE` or `SET SESSION AUTHORIZATION`.
- The reader cannot SELECT `public.addresses` or the private capability table, INSERT a capability, or mutate the consumed record.
- The issuer cannot call the one-use redemption function or update addresses.
- An issuer-side owner-filtered `INSERT ... SELECT` returns zero rows for a foreign customer/address pair and inserts exactly one capability for the matching pair.
- The reader's redemption rejects wrong customer, address, cart digest and token; the correct token yields only city/state/postal/country; second use returns nothing.
- All tokens are generated with CSPRNG and only the SHA-256 digest is persisted.

## Important limits

**The SQL fixture is ONLY for disposable CI.** Its test-only RLS policies are deliberately broad enough to permit an isolated issuer login to exercise the owner-filtered INSERT. They do not establish a safely authenticated production issuing authority. A compromised issuer possessing direct INSERT privileges could create a forged capability. Thus **never copy the fixture grants or policies to production.** A further SQL issuance function/service boundary with restricted, externally verified customer context and explicit misuse tests must precede any live issuer role.

The PR #390 Supabase Auth verifier is tested separately via an injected `getUser` client; this database test does **not** make a live network call to Supabase Auth. A complete end-to-end production auth-to-SQL trust path, a secure worker handoff, independent signer's key management and dedicated login provisioning are pending.

No production schema migrations, SQL grants, secrets, login roles, customer routes, payments, fulfillment, product publication, or stock reservations are included.
