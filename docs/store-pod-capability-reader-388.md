# POD capability-only customer address reader — PR #388

PR #387 was merged and all three workflows passed. Its migration has now been installed separately in the linked Supabase project. Live verification confirms the private capability table and redemption function exist, RLS is enabled, **neither authenticated nor service_role can EXECUTE** the function, and no capability records exist.

## The change

The PR #375 authoritative resolver previously queried `public.addresses` directly, despite the future restricted reader being intentionally denied broad address access. This PR **removes that direct SELECT path**. The resolver now requires a high-entropy, 64-lowercase-hex opaque capability token and the exact signed lookup digest, checks the dedicated reader's `current_user` and `session_user`, and calls only `private.redeem_evo_store_pod_address_lookup(token,customer_id,address_id,lookup_digest)`.

The server-only PR #386 gate first verifies the trusted Ed25519 lookup proof against an **independently authenticated customer ID, trusted issuer ID, expected nonce and public key**, then forwards the signed claim's canonical lookup digest—not an independently caller-supplied digest—to the resolver together with the separately held token. The resolver continues authoritative mapping, currency, price, active-product, and shipping input verification after address redemption.

The database redemption function, installed in PR #387, only returns country, state, postal code and city when it atomically consumes an unexpired, unused capability for the matching customer and saved address's actual `user_id`. The token is never intended for browser storage or a public API.

## Limits and next gates

The use of an address capability is **single-use**, so if a subsequent Printful mapping/price check fails, the consumed token cannot be replayed. A future issuer must authenticate the customer again and mint a new capability for a new attempt. No issuance code, signer credentials, role provisioning, reader EXECUTE grant, worker secrets or public route is introduced by this PR.

Important: the issuer must independently authenticate the customer session, verify ownership and the signed canonical cart intent, mint a CSPRNG token, and store its SHA-256 digest under a narrow separately reviewed issuance authority. No component may construct its own authorization from a browser-provided customer UUID. The POD reader and writer still require **distinct physical database LOGIN sessions**.

This PR contains **no new migration**; PR #387's table and function are installed but ungranted. It does not activate customer checkout, payments, Printful order submission, inventory reservation, product publication or quote fulfilment.
