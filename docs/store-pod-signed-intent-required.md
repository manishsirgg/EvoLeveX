# Mandatory signed-intent consumption for every POD quote — PR #382

This PR closes the bypass identified after PR #381. Until this change, the private quote header could, in principle, be inserted without the nonce ledger if a future worker gained INSERT privileges. PR #382 introduces a **deferrable constraint trigger** on every new private POD quote that checks for exactly one matching consumption by quote ID, customer ID and idempotency key at transaction constraint evaluation. If no matching row exists, the entire transaction fails. The existing ledger composite FK and uniqueness constraints already prevent a consumption from referencing another customer's quote or duplicating an intent.

The signed atomic writer in PR #381 inserts header, lines, and consumption in one transaction, then calls `SET CONSTRAINTS ALL IMMEDIATE` before COMMIT. That sequence satisfies the new guard. The legacy unsigned quote writer from PR #374 is deliberately retired: its preserved export always throws `STORE_POD_UNSIGNED_QUOTE_WRITER_DISABLED`, and contains no SQL inserts.

**Limits:** The trigger proves the *presence and relational identity* of a consumption row, not the validity of an Ed25519 signature or the tax/Printful provenance. Source authentication remains with the separately isolated verifier. There are still no dedicated worker roles, table grants, RLS policies, customer routes, payment collection or automatic fulfilment.

## Rollout

1. Inspect the disposable PostgreSQL CI migration/test results and GitHub/Vercel checks.
2. Merge PR #382 after all required checks pass.
3. Separately apply `20261201140000_store_pod_quote_signed_intent_required.sql` to the connected Supabase project, once, and verify the constraint trigger is enabled. A Vercel deploy cannot apply SQL.
4. Before any future role provisioning, run database integration tests proving (a) header plus lines without ledger rolls back, (b) signed header plus valid ledger inserts atomically, and (c) duplicate nonce fails without creating a second quote. Do not use live customers or payment processing for these checks.

Do not enable POD publication, customer checkout, payments or Printful fulfilment. Keep all non-payable quote constraints intact.
