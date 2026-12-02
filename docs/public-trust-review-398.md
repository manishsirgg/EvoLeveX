# EvoLeveX public trust foundation

Five explicit routes and a shared renderer are implemented. Drafts are local-development-only, not indexed, and intentionally not linked from production footer or registration. Do not remove the guard or add public links until approved copy is ready.

Source evidence: auth/register/page.tsx collects name/email/password; account/profile/profile-form.tsx supports display name, username, bio and avatar; circle/new/actions.ts publishes discussions; lib/view-tracking.ts sets a 30-day viewer cookie. Earlier launch safety review documents Razorpay and commerce paths. This is not a full data-flow audit.

Owner review required:
- Confirm contracting/operator legal name, postal address, support and privacy/grievance contact, applicable jurisdictions and eligibility/age policy.
- Confirm retention, deletion, access/correction, consent/withdrawal, security incident and grievance procedures; inventory all processors, transfers, analytics, embedded media, storage and production cookies.
- Confirm community enforcement, appeals and user-content licence.
- Confirm digital and physical purchase terms, refund/cancellation, shipping, taxes, delivery, digital entitlement and donation policies; verify actual payment mode before activation.
- Review applicable Indian DPDP Act/Rules (official government overview: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190655&lang=1&reg=3), consumer and other relevant laws with qualified counsel; no compliance certification implied.

Acceptance: review every draft in local dev; verify all five routes return not-found in production builds; after approval publish final copy, add footer links and registration notice, verify mobile/navigation/accessibility and record policy version. No consent tracking or commerce change in this increment. L02/L03 remain open until approved public notices exist.
