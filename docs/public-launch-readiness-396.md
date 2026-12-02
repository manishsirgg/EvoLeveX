# EvoLeveX V1 — Public launch readiness

## Scope and evidence
Repository main tree inspected: 9d3656888092e23b632a1e6c0efea1f24dc398b4 (2026-12-02). Route inventory is static evidence, not a production acceptance test. No commerce activation, database migration, credentials or runtime changes are authorized by this document.

## Route inventory
| Surface | Existing routes / source evidence | Acceptance test pending |
| --- | --- | --- |
| Homepage | src/app/(site)/page.tsx; shared site header and footer | Guest navigation, mobile, registration CTA |
| Auth | /auth/login, /auth/register, /auth/confirm, /auth/forgot-password, /auth/recovery, /auth/reset-password, /auth/error | Disposable account registration, confirmation, login, reset, logout |
| Daily | /daily, /daily/[slug]; admin daily list/new/edit/preview; likes/bookmarks/views APIs | Publish draft, guest read, filters, pagination, member interactions |
| TV | /tv, /tv/[slug], /tv/series/[slug]; admin TV and series routes; likes/bookmarks/views APIs | Publish video, playback, filters, series, member interactions |
| Circle | /circle, /circle/new, /circle/topic/[slug], /circle/discussion/[slug]; admin topic/discussion/report routes; interaction APIs | Create discussion/reply, report, moderation, cross-user denial |
| Vault | /vault, /vault/[slug]; admin products/categories; orders and download APIs | Catalog, safe purchase state, entitlement denial |
| Store | /store, /store/[slug], /store/cart, /store/checkout; admin products/categories/orders/readiness/printful; checkout APIs | Catalog, safe disabled purchasing, no unauthorized fulfillment |
| Account | /account plus profile, security, library, orders, addresses, saved content, notifications | Guest redirect, member ownership, logout |
| Admin | /admin plus editorial, moderation, commerce and webhook management | Guest denial, non-admin denial, permitted admin actions |
| Development | /dev/test-vault-order | Ensure unavailable to public production users |

Account layout redirects unauthenticated users; admin layout calls requireAdmin, which checks verified user and role assignments. These are static observations, not a full RLS or server-action authorization audit. Public Daily/TV/Circle/Vault/Store landing pages implement data-backed rendering and empty/error states; actual content and production connectivity are unverified.

## Launch blocker register
| ID | Priority | Evidence / status | Exit criterion |
| --- | --- | --- | --- |
| L01 | P0 | Development payment test page has no page-local guard; production reachability unknown | Production route unavailable; verify direct URL; review underlying APIs separately |
| L02 | P0 | No dedicated privacy route found; footer has no policy links | Owner-approved accurate privacy notice and reachable footer link |
| L03 | P0 | No dedicated terms route found | Owner-approved terms/community rules and reachable links |
| L04 | P1 | Homepage has eight disciplines | Align with approved ten-category editorial taxonomy after checking database taxonomy |
| L05 | P1 | No dedicated sitemap implementation found | Public canonical published URLs only; exclude account/admin/dev |
| L06 | P1 | No dedicated robots configuration found | Verify crawler policy; never use robots as access control |
| L07 | P1 | Generic create-next-app README | Document actual setup and non-secret operational procedures |
| L08 | P0 | Production commerce availability not verified | Incomplete purchase paths fail closed server-side; no new live transactions during audit |
| L09 | P0 | Content and publishing not tested | Publish and view real approved article/video; seed community topics and discussions |
| L10 | P0 | Browser and role journeys not tested | Desktop/mobile smoke tests; guest/member/admin separation; no blocking errors |
| L11 | P0 | Current production deployment/domain mapping not verified in this audit | Match deployed commit to reviewed main; verify domain and HTTPS |
| L12 | P0 | Footer includes donation button; runtime destination/availability not reviewed | Verify behavior and disable misleading or unfinished payment entry points |

## Implementation order
1. Verify production deployment identity and perform guest route smoke tests without purchases or writes.
2. Close confirmed development-route and unsafe commerce exposure; retain all existing payment safeguards.
3. Add approved policies, community rules and contact information. Do not invent operator identity or legal practices.
4. Test registration and editorial publishing with authorized disposable fixtures; test guest/member/admin denial and cross-user boundaries.
5. Populate real founder-approved articles, videos and community topics; verify mobile navigation and empty/error states.
6. Add SEO and operational documentation, then repeat smoke tests and review release gates.
7. Public content/community launch only after P0 gates pass. Commerce activation remains a separate release with payment and fulfillment acceptance tests.

## Evidence and release decision
Record commit/deployment identifier, date, route, role, expected result, actual result and pass/fail for each check. Do not record passwords, tokens or personal customer data. A green CI build alone is not evidence of a successful user journey. This audit is partial: local clone failed due to network DNS restriction; source was inspected via GitHub API. No browser session, production database or live payment test was performed. No launch approval is implied.
