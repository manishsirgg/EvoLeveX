# Signed customer-owned POD lookup authorization — PR #386

PR #385 is merged, and all three GitHub workflows passed on its final commit. Its disposable worker logins demonstrated restricted mapping access and atomic signed quote writes. **Customer address lookup remains intentionally denied in the disposable login model and has no production grant.**

This PR introduces a two-part, disconnected authorization boundary:

1. A pure Ed25519 signed lookup contract, minted by a future *independently authenticated* issuer. The signed claim binds issuer identity, authenticated customer UUID, saved address UUID, requested currency, canonical variant IDs and quantities, unique nonce, audience, issue time and expiration (maximum 60 seconds). Any altered customer/address/cart/currency, wrong key, wrong issuer/nonce or expired proof is rejected.
2. A server-only gate that verifies the signature and exact independently expected customer ID **before** calling the existing restricted PostgreSQL reader resolver. The resolver continues to query addresses using both `id` and `user_id`, verifies synchronized Printful mappings and pricing, and enforces its independent `current_user=session_user=evo_store_pod_quote_reader` requirement.

The signing function does **not** establish the customer's session, create a nonce registry, prove ownership of the saved address, provision reader SELECT access or authenticate tax/Printful availability. Only a future isolated issuer that has validated the customer's session may create a proof. The verifier must receive the customer ID, issuer identity, nonce and trusted public key from independent authorization context, never from browser JSON. A signed proof by itself cannot grant SQL permissions.

This PR adds no database migrations, roles, RLS policies, credentials, customer routes, checkout, payment or Printful dispatch. The next step is designing and testing a truly narrow per-customer SQL address-lookup capability, without granting the reader unrestricted SELECT on `public.addresses`. Production roles remain absent, and all POD quotes remain non-payable/non-fulfillable.
