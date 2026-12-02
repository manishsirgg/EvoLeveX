# Member experience acceptance — PR 399

Source inspection: existing sign-in validates a same-origin return URL; account layout checks verified user, admin layout calls role-based requireAdmin; confirmation and recovery exchange Supabase codes; reset page checks a recovery cookie against verified user. No change to these trust boundaries, Supabase APIs, grants or database schema in this PR.

Changes: registration and resend synchronous in-flight guards; clear passwords after successful signup; avoid unconditional confirmation-delivery claim; link auth screens to home; actionable expired-link recovery navigation; distinguish password update success from sign-out failure.

## Required deployed checks (use an authorized disposable account)
- Guest: home → registration → home; login → forgot password → home; error page offers sign-in, reset and register.
- Register once, check actual confirmation delivery, click link, verify profile exists. Repeated clicks should not trigger concurrent requests.
- Sign out and sign in; verify requested same-origin return path, external URL rejection, account overview and profile edits.
- Request reset, verify expired/used links fail, complete valid reset, verify old password fails and new password works; sign-out should complete or show distinct warning.
- Guest cannot access account/admin; ordinary member cannot access admin; authorized admin can access admin. Verify cross-user data access is denied by RLS independently.
- Check mobile forms, keyboard navigation and account navigation; capture errors without credentials or tokens.
- Verify email configuration and recovery behavior on the actual deployment; no auth or email delivery claims based only on static review.

CI source regression tests are not behavioral browser tests. Legal notice publication, consent/eligibility decisions, runtime auth and recovery security acceptance remain open. No production mutation or email delivery test performed in this PR.
