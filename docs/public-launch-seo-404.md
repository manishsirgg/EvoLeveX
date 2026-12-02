# Dynamic editorial sitemap — PR 404

The six stable public hubs are retained. Request-time sitemap adds published Daily articles with due non-null publication timestamps, active TV videos with due or null publication timestamps, active TV series, active Circle topics and published Circle discussions. Each query uses an independent anonymous publishable-key client without user cookies or service credentials, applying existing public route visibility predicates in addition to RLS. Alternate valid article canonical URLs are excluded. Invalid slugs are excluded. No fabricated last-modified dates.

Each source uses ordered 200-row pages and a maximum of 10,000 rows. Failed sources contribute no entries; stable hubs remain available. Missing configuration also falls back to hubs. Before reaching this capacity, partition sitemaps to comply with search engine URL limits (combined maximum could exceed 50,000 by six hubs). No Vault/Store detail pages until separate commercial verification; no private, admin, development, checkout or unpublished policy URLs.

Acceptance: inspect deployed XML unauthenticated and signed in; ensure output is identical for the same data. Verify approved published details resolve publicly and scheduled/hidden/removed content is absent; check canonical overrides, query failures and publish/hide transitions. Confirm actual URL counts. Submit sitemap in Search Console after public launch authorization. Missing Daily/TV details explicitly request no indexing.

Structured data, branded social images and Search Console ownership/submission are not implemented in this PR. No database or content mutations, no schema changes. CI and live browser checks pending.
