# POD single-use address lookup capability — PR #387

This migration adds **private, ungranted** capability storage and one restricted address projection function. It is not a checkout endpoint and does not activate any production login, signing keys, payments, orders, or fulfillment.

## Security model

A future independently authenticated issuer must verify the customer session and the PR #386 signed lookup intent, generate a cryptographically random 32-byte token, and insert **only its SHA-256 digest** with the authenticated customer UUID, saved address UUID, exact canonical cart/lookup digest, and an expiry no later than 60 seconds after issuance. No issuer implementation or INSERT privilege is included here.

The redeem function checks `session_user` is exactly `evo_store_pod_quote_reader`, validates the 64-character token and lookup digest, and atomically consumes only one matching, unexpired authorization whose address's actual `user_id` equals the authorization's `customer_id`. It returns **only** country, state, postal code and city. Parallel redemption attempts serialize on the authorization row, so the token is single-use. No customer PII beyond these four fields is returned. The table has RLS enabled and no grants or policies; the function explicitly revokes PUBLIC/anon/authenticated/service_role EXECUTE.

**Important:** SECURITY DEFINER makes `current_user` the function owner, so authorization is checked using genuine `session_user`. The future reader login must connect directly, not borrow a privileged connection via `SET ROLE`. A bearer token is not user authentication; it must never reach a browser or be issued based only on client JSON.

## Integration and remaining limitations

The existing PR #375 resolver still uses a direct `public.addresses` query. It is **not switched to this new function yet**. A future PR must connect the restricted reader through this redemption function, explicitly bind the signed PR #386 lookup digest to the token, and solve the two-session handoff without expanding access.

No production EXECUTE grant or capability issuance path exists. This PR adds an isolated PG15/17 integration suite using a synthetic customer/address pair and a disposable restricted reader login. The tests prove ungranted access denial, limited response fields, actual owner match, wrong address/customer/cart failure, expiry, replay rejection and concurrent single-winner consumption. Disposable test grants never apply to production.

## Deployment

Merge only when both PostgreSQL database integration variants and application/Vercel validation pass. The SQL migration must be reviewed and applied **once** to the linked Supabase project after merge; application deployment alone does not install it. Verify the function and table exist with RLS enabled and no client/user EXECUTE grants. Do not create a reader role or grant EXECUTE in production until the issuer, lookup adapter and secure handoff are separately reviewed and tested.

The private POD quote remains non-payable and non-fulfillable. The Printful publication lock, Razorpay payment lock and Printful order-execution lock remain unchanged.
