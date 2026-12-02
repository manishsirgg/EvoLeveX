# Evo Circle launch readiness — PR 401

Source review confirms discussions, replies, likes, bookmarks, reporting, view tracking, topic management and administrative moderation. This is not a production acceptance test.

Changes: reuse the existing same-origin helper on report/like/bookmark mutation endpoints; reject null/nonobject bookmark payloads; preserve reply text on returned validation or submission errors; cap collision slugs to 120 characters and redirect successful discussion creation to its detail page; revalidate community listings on replies and public/saved routes on moderation; preserve short metadata descriptions.

## Acceptance (authorized disposable members and admin)
- Guest can browse public topics/discussions but cannot create, reply, like, save or report without authentication.
- Member creates a discussion, lands on its detail, sees confirmation; duplicate long titles produce unique slugs at most 120 characters.
- Invalid or rejected reply preserves text; successful reply clears it; verify repeated replies and nested threads.
- Verify likes, saves, reports, duplicate report handling and rejection of explicit cross-site origins for POST/DELETE; existing origin helper allows absent Origin when not marked cross-site.
- Admin pins, locks, removes/restores discussion and replies, reviews reports; verify guest visibility, saved content, and locked discussion denial.
- Verify ordinary member cannot access administrative routes or mutate others' data directly. RLS, concurrency, spam controls, and actual moderation capacity require separate production acceptance.
- Seed approved community topics and discussions, review privacy and community rules before launch.

Source regression tests added; no database, payment or production configuration change. CI and live browser verification pending. No content seeded or published.
