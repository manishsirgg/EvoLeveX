# Public launch safety — first remediation

The Vault diagnostic page now returns not-found outside local development and opts out of indexing. A source regression test verifies the guard precedes currency loading; it does not replace a deployed HTTP smoke test.

## Commerce source review
- Store checkout reservation, finalization and intent claim routes require explicit server environment flags. Finalization and intent responses do not enable provider payment. Actual deployment flag values and database grants remain unverified.
- Vault digital product pages already expose Buy Now and call the authenticated Vault order and Razorpay provider order APIs. Those routes have origin and user checks, but the examined code does not require a separate launch flag. Existing paid access and verification/webhooks must not be disrupted by a future purchase pause. Review direct RPC access separately; UI hiding is insufficient.
- The shared footer loads a Razorpay donation button. Confirm intended operation and owner approval before public promotion.
- Do not infer live or test mode, purchase readiness or database safety from source alone.

## Acceptance checks
- After preview deployment, GET /dev/test-vault-order as guest and member: expect not-found and no diagnostic form. Repeat on production after merge.
- Verify local development still supports authorized diagnostic testing with test-only credentials.
- Run application validation and applicable deployment checks.
- Keep L01 open until deployed behavior verified; L02/L03 policies, L08 commerce and L12 donation readiness remain open.
- No purchase, provider order, production configuration, database migration or permission change is performed in this PR.

Next: confirm actual commerce operating mode and approved purchase policy; prepare privacy/terms from verified operator details and actual data handling. Do not invent legal terms or disable existing payment settlement paths.
