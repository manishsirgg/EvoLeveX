# Independently verified Supabase customer session before POD capability issuance — PR #390

PR #389 is merged and both GitHub workflows passed. The staged address capability issuer previously accepted a typed `VerifiedPodCustomerContext`, but TypeScript shapes do not authenticate a caller. This change adds a **real network-backed Supabase Auth identity boundary** before the existing issuer is invoked.

The pure `authenticatePodLookupCustomer(accessToken,input,auth)` function checks that the opaque access token is well-formed, obtains the actual user through `auth.getUser(accessToken)`, rejects errors/missing users, and requires the returned UUID to equal the canonical request customer ID. It never trusts a decoded JWT, cart-provided ID or `user_metadata`. The new server-only adapter uses `@supabase/supabase-js` with a publishable key, no persistence, no automatic refresh and no URL-based session handling, and calls Supabase `auth.getUser(token)`. No service-role key is required for that user validation.

The server-only `authenticateAndIssuePodAddressCapability` composes this authenticated lookup with PR #389's issuer. It passes the **Supabase-verified** customer ID into the issuance identity, then relies on the separate SQL issuer login and the owner-scoped `INSERT ... SELECT` followed by the PR #387 one-use redemption check. The signing key, independently expected issuer ID, access token, auth adapter and database session must all be injected by a trusted internal orchestrator; no browser can directly invoke the composition.

## Security boundaries still required

There is **no HTTP route, database login, RLS grant, capability issue endpoint or deployment secret** introduced here. This is a staged composition, not an independently hardened service: its auth dependency and issuer ID are injectable, so it is safe only when constructed by a trusted internal worker, never from browser-controlled dependencies. Before production operation, add dedicated credential/configuration loading, rigorous session revocation expectations and session-ID checks where required, exact role policies, tests against live Supabase Auth, logging that excludes tokens, and an independently reviewed internal orchestration boundary.

Supabase `getUser(token)` verifies the current user with Auth rather than trusting local token decoding, but this change does not verify shipping taxes, Printful inventory/production, payment consent or quote fulfilment authority.

No database migration is needed. Product publication, checkout, Razorpay charging and Printful order submission remain disabled.
