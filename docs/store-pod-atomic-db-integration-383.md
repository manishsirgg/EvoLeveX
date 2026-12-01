# POD atomic quote/nonce PostgreSQL integration regression — PR #383

The PR #382 mandatory signed-intent constraint was separately applied to linked Supabase and verified enabled. This PR contains **no production migration or app runtime change**. Instead, it registers a disposable PostgreSQL 15/17 integration suite against real quote, mapping, integrity and nonce-ledger migrations.

The suite resets only the harness-pinned local Supabase project, installs the real migrations, creates synthetic users/products/Printful mappings, then verifies:
1. A valid mapped quote/line without a signed-intent ledger record fails deferred integrity validation and rolls back.
2. A quote + mapped line + corresponding nonce consumption commits atomically, with payment_ready and fulfillment_ready remaining false.
3. Reusing the same worker nonce for a different quote fails, with the second quote rolled back.
4. A second consumption of the same quote fails, consumed authorization remains immutable, and record counts are unchanged.

A local-only compatibility helper mirrors the production immutable currency whitelist because the disposable bootstrap predates that helper; it is never shipped to production by this PR. The test uses fake identities and does not run against the connected Supabase project. The **signature cryptography** and externally authenticated Printful/tax evidence remain separate from database assertions; these tests do not claim to prove those sources.

After all database/application checks pass, continue to narrowly scoped role and worker readiness audits. Do not provision unrestricted table inserts or enable payments/fulfilment.
