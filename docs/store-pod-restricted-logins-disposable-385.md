# POD restricted PostgreSQL login integration — PR #385

PR #384 is merged and both its Application Validation and Store Expiry Cron checks passed. This PR tests actual `node-postgres` connections with **two separate disposable PostgreSQL LOGIN identities** instead of using `SET ROLE` on a privileged connection.

The existing disposable PostgreSQL 15/17 CI harness resets a pinned loopback Supabase database, loads the real Printful mapping/quote/integrity/consumption migrations, and installs a **test-only SQL fixture** with `evo_store_pod_quote_reader` and `evo_store_pod_quote_writer` logins. Credentials are plainly marked disposable and NEVER deployed to or created in production.

- The reader can query test Printful mappings but cannot write quotes, read quote headers, or query customer addresses.
- The writer has narrow INSERT and header-id RETURNING permissions to the quote/line/nonce evidence tables but cannot read provider mappings or customer addresses, update quote headers, or assume the reader role.
- Both must report matching `current_user` and `session_user`, must not be superusers or BYPASSRLS principals, and cannot use `SET SESSION AUTHORIZATION postgres`.
- Writer's attempted quote + line without ledger must roll back under the deferred signed-intent trigger. The quote + line + matching consumption should commit together, and the resulting quote remains permanently non-payable and non-fulfillable.

## Important unresolved security design

This is a **disposable privilege-model test**, not a production role migration or a complete authorized quote workflow. The fixture uses permissive per-role INSERT policies for test tables to exercise the existing database constraints; it does **not** establish upstream customer/tax/Printful proof provenance or safe production write authorization. Test-only reader mapping policies are broad, and **customer address reads are intentionally denied** pending a narrowly scoped per-customer ownership capability. Do not copy the fixture into a live Supabase SQL editor, migration or Vercel environment.

Before provisioning production logins, design and independently review the authenticated customer-address lookup, provider/tax attestation and two-session handoff. Then add role-specific security-integration tests against that finalized design. No production credentials, RLS policies, grants, migrations, customer checkout, Razorpay payment or Printful fulfilment are included in this PR.
