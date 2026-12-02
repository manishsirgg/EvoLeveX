# Production corrections — PR 405

Vercel production deployment bec0ebd serves www.evolevex.com; apex redirects permanently. Align inspected public canonical metadata, URL helpers, robots and sitemap with the existing www destination. Preserve legacy article backlinks through an explicit permanent Next.js redirect.

Production data correction executed 2026-12-02: updated only two known article canonical overrides (matching their previous exact values), and deleted Global Affairs series only when no videos referenced it. Returned two corrected articles and one deleted series. No articles or videos deleted, no schema or permissions changed. Staging not modified. Data correction precedes application merge; old sitemap may temporarily omit these articles until new deployment.

Acceptance: confirm both articles resolve at www canonical URLs, appear in sitemap, and old article address redirects; verify retired series returns not-found and is absent from TV and sitemap. Check www robots and sitemap and all five public hubs. CI and deployed validation pending. No claim of exhaustive URL scan or full end-to-end acceptance. Legal policy publication and commerce readiness remain separate.
