# Architect release and feedback

- **Status** · Verified locally. See the deployment history for live release status.
- **Coordinator** · Codex, T-20261218-alichitect-release, 2026-12-18.
- **Checkout** · `ali_wt/updates-2026-12`, branch `updates/2026-12`, based on `ab72238`. Integrate into `main`.
- **Scope** · Ship the [session, export and language changes](2026-12-17-sessions-and-locales.md), [catalog review](2026-12-17-opus-localization.md) and private feedback collection. AI workflow recommendations are separate.

## Ownership and dependencies

The coordinator integrated the Worker, web menu, database and tests. A localization reviewer supplied the additional form and menu copy in all 16 languages. These additions postdate the earlier Opus review. Other reviewers checked migration safety, feedback access and AI workflow behavior.

## Decisions and interfaces

- Approved users can open `/feedback` from the account menu or account page. The in-app link opens a new tab so a diagram stays open.
- The Worker accepts suggestions and bug reports with up to 3,000 characters and ten submissions per account per rolling hour. Each form has a submission ID to handle retries. The request must be same-origin and match the active account.
- Each record holds the account ID, type, message, timestamps and submission ID. The admin inbox joins the current name and email. No screenshots, session contents or emails are automatically sent. Deleting an account cascades to its feedback.
- `/admin#feedback` shows 20 entries per page, newest first. Admins can mark entries reviewed and reopen them. An inbox read failure leaves account administration available.

## Validation and review

- Web suite passed 966 tests and skipped one. Worker passed 405 and skipped eight. Web and Worker type checks, production preflight, web build and Worker bundle check passed.
- After fixing header overflow at tablet width, 30 targeted Worker checks passed. The local browser exercised submission, review and reopen against a SQLite-backed Worker with synthetic accounts. Form and inbox layout checks passed in all languages at 390, 768, 1024 and 1280 px.
- The landing and restored-session layout checks passed in all languages. See the earlier handoffs for PDF verification.

## Remaining work and blockers

Human language sign-off is outside this release. The workflow layout and model selection investigations used local fixtures. No live design model was exercised.

## Integration and release

Apply D1 migrations `0015_japanese_language.sql` and `0016_feedback.sql` via the normal production deploy workflow. Numbers 0013 and 0014 belong to other projects or workstreams. Check D1 migration records, foreign keys, existing brief counts, health, localized sign-in and access controls after deployment. Leave the paused sync work and local research untouched.
