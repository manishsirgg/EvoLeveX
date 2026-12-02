# Public launch brand and mobile readiness — PR 402

Retain existing dark surfaces, gold accent, ecosystem structure and commerce controls. Apply approved Montserrat heading and Inter body typography using existing next/font infrastructure; retain Geist Mono for technical labels. Align homepage copy and eight disciplines with the current production taxonomy (corrected in PR 403); this does not migrate database taxonomy. Introduce a root not-found page, not a replacement for existing route-specific not-found boundaries. No new logo invented or supplied.

Responsive refinements: mobile navigation at widths through 1280px, scrollable panel, minimum touch targets, Escape dismissal and focus restoration, auth navigation dismissal, narrow viewport hero scaling. Breakpoint selection is a proposed implementation decision pending visual testing.

## Acceptance
- Check desktop at 1440/1920 and mobile/tablet at 320/375/390/768/1024/1280 widths, including signed-in and signed-out states.
- Check actual rendered fonts, contrast, overflow, keyboard focus, menu scrolling and dismissal, cart/currency controls and footer.
- Verify homepage, Daily, TV, Circle, Vault, Store, auth, account and admin remain usable. Check branded 404 for unknown URL and restricted diagnostic route; route-specific not-found pages may differ.
- Verify free registration copy matches operating policy; verify database editorial categories separately.
- Confirm production logo asset before replacing wordmark; no new brand artwork in this PR.

Source checks only; no browser visual comparison or local build executed. CI and deployed acceptance pending. Legal drafts remain unpublished, commerce and Supabase schema unchanged.
