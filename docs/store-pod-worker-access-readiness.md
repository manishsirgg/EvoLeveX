# POD restricted-worker access readiness — PR #384

This step adds a **read-only, fail-closed database privilege baseline** before granting credentials or connecting an authenticated POD quote worker. It creates no roles, passwords, RLS policies, grants, routes, transactions or provider requests.

## Live findings (December 1, 2026)

- PR #383 is merged and its Application Validation, Database Integration and Store Expiry Cron Integration checks passed.
- The mandatory signed-intent trigger is enabled on the linked Supabase project's private quote table.
- All checked POD quote/nonce private tables have RLS enabled, and the inspected triggers are enabled.
- Neither `evo_store_pod_quote_reader` nor `evo_store_pod_quote_writer` is provisioned. **Execution is therefore not ready.**

## What the checker evaluates

`inspectPodWorkerAccess(query)` is a testable, side-effect-free SQL metadata audit. It fails closed unless both dedicated worker identities exist as non-superuser, non-BYPASSRLS logins with no database/role creation rights; specified private tables have RLS enabled with no permissive policy granted to PUBLIC; required quote, nonce and immutability triggers are active; and all three ordinary application roles (`anon`, `authenticated`, `service_role`) cannot INSERT into private quote headers, quote lines or consumption records.

**This is only a baseline, not authorization to operate.** The checker does not yet prove the planned worker's precise effective table privileges, ability to use private schema, ownership of a connection, RLS behavior with multiple policies, or protection against future superuser/owner access. A later PR must test exact least privileges using actual separate test logins on disposable PostgreSQL and prove permission-denied behavior before provisioning any production credentials.

## Architecture issue to resolve

The PR #375 authoritative input resolver requires the distinct login `evo_store_pod_quote_reader`; the PR #381 signed quote writer requires `evo_store_pod_quote_writer`. Each checks **both** current_user and session_user. They therefore cannot run through the same PostgreSQL authenticated session. A future orchestrator needs an explicit two-session trust boundary or a redesigned reviewed capability, not `SET ROLE` or elevated `service_role` shortcuts.

No production permission changes or customer charges are made by this PR. POD publication, Razorpay checkout and Printful fulfilment remain disabled.
