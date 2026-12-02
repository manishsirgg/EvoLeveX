# Editorial launch readiness — PR 400

Source review confirms Daily draft/publish/schedule/archive, image upload, tags, SEO and preview; TV video and series management, publication/visibility, preview and public embedded playback. Existing public queries filter visibility and publication time. These are not runtime acceptance results.

Changes: new TV editor defaults to hidden; explicit local-device time to UTC conversion, server validation of explicit ISO timestamps, public route invalidation after video or series changes, and View public links for published Daily and publicly eligible TV entries. Existing active checkbox remains an explicit editor choice. Browser timezone and hydration behavior need verification; DST overlap follows browser Date interpretation. No schema, RLS, provider or payment changes.

## Acceptance matrix
- Daily: create draft with title/body/category/image, preview, verify guest cannot see draft; publish approved article and use View public. Verify tags, image, mobile rendering, SEO, likes/bookmarks and archive visibility.
- TV: create hidden video, preview and verify guest cannot see it; make public and use View public; verify actual YouTube playback, thumbnail, series, likes/bookmarks.
- Schedule a video in device timezone (India example 12:00 IST = 06:30 UTC), confirm hidden before due time and visible afterward; edit without changing time and verify original instant preserved. Test mobile/desktop and non-UTC timezone.
- Hide a previously public video; change series/slug and verify public discovery and old route visibility. 
- Use an authorized admin and disposable/approved editorial content only; do not publish test junk to production.
- Confirm ordinary members and guests cannot mutate editorial content; database-level authorization remains separate acceptance.
- Populate founder-approved launch content and verify actual live content availability before declaring launch readiness.

Regression tests committed; CI and browser checks pending. No production content has been inserted.
