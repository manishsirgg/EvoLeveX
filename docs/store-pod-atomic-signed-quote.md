# Atomic signed POD quote writer — PR #381

PR #380's single-use ledger has been applied separately to the linked Supabase project and verified present, with zero ledger and quote records. PR #381 introduces a **disconnected** adapter that inserts the quote header, all quote lines and the signed-intent consumption in a single serializable transaction. A failed statement or deferred integrity check triggers a rollback; a duplicate nonce/idempotency key is rejected by database uniqueness constraints. The adapter verifies an Ed25519 signature, expected worker, independently supplied nonce, freshness and the complete quote digest before starting the transaction.

**Not enabled:** The dedicated `evo_store_pod_quote_writer` login, its RLS permissions, customer route, service worker, signing-key management and external tax/Printful authority are not provisioned here. This code cannot execute against the private tables using existing application roles.

## Critical next gate

The pre-existing `persistPreparedPodQuoteWithRestrictedSession` adapter from PR #374 is an unsigned, ledger-unaware writer. It remains inert because it has no database permissions. **Before ever granting a dedicated role access to quote tables, remove/retire that legacy writer or make its use impossible**, and ensure a DB-level constraint or restricted function prevents any header/line creation without exactly one consumed proof. Otherwise granting a role could allow bypassing the new ledger. The ledger currently has no DB constraint that requires *every quote* to have a consumed intent, because the new adapter and schema are staged separately.

The caller must independently authenticate the customer, saved address and its complete canonical destination digest; verify live mapped and approved variants, pricing, Printful production availability, provider rate and authenticated tax evidence; pin a trusted Ed25519 public key; establish a separately authenticated dedicated SQL connection with identity checks; and design retry/reconciliation for uncertain COMMIT outcomes. A valid signed proof is not proof of externally sourced tax, Printful feasibility or permission to charge.

No checkout routes, grants, keys, migrations, stock writes, Razorpay payment orders or Printful fulfilment requests are added in PR #381. Existing quote payment_ready and fulfillment_ready restrictions remain permanently false.
