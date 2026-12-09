# Task: Apply the December 2026 updates to the booth edition

- Status: review
- Coordinator / contact: Claude Code session `claude-code:win-hleo02ujodn:35292bdb` (shared brain task `T-20261209-alichitect-booth-updates`)
- Updated: 2026-12-09T10:30:00+09:00
- Branch / checkout: local branch `booth` in `C:\Users\mendo\ali_wt\booth`. Not pushed (the branch has no remote).
- User scope: apply the December updates (Japanese, the model and product catalog refresh, prices by deployment region) to the booth edition. Push and deploy were not requested.

## Ownership and dependencies

| Agent / session | Outcome | Files it edited | State |
| --- | --- | --- | --- |
| Coordinator | renumbered the Japanese migration so it does not share `0014` with the booth's lead table | on `updates/2026-12`: `apps/worker/migrations/0015_japanese_language.sql`, three Worker tests, `CLAUDE.md`, `docs/DEPLOY.md`, the December handoff record | committed `ab72238` |
| Coordinator | merged `updates/2026-12` into the booth line and added Japanese to the booth's own surfaces | `apps/web/src/i18n/strings.json`, `packages/core/src/booth.ts`, `apps/worker/src/{booth-leads,pages/booth}.ts`, `apps/worker/test/booth.test.ts`, the two booth check scripts, `docs/BOOTH.md`, `docs/DEPLOY.md`, `CLAUDE.md` | committed `c4351db` |
| Qwen (`tools/qwen/ask.ts`, `qwen4-max`) | first draft of the 58 Japanese booth strings from the glossary and style guide | none (draft only) | reviewed and revised by the coordinator |

The December work itself is recorded in [2026-12-08-japanese-prices-catalog.md](2026-12-08-japanese-prices-catalog.md).

## Decisions and interfaces

- Migration numbers: `0013` reserved for session sync, `0014` the booth's lead table, `0015` Japanese. The Japanese migration was written as `0014` and renumbered before any push or deploy, because Worker tests leave migrations out by number prefix (`makeD1Without('0014_')` would also have dropped the lead table).
- `BoothLang` is `en | ko | zh | ja`. A lead stores `lang` beside `consent_version`; together they name the notice the visitor agreed to. Adding a language keeps `BOOTH_CONSENT_VERSION`; changing the wording of any language bumps it.
- The leads review page stays English apart from its title, as it was for Korean and Chinese.
- Kiosks still hide export, pricing, changelog, sessions and account features; the merge added no new kiosk-visible feature except Japanese in the language switch.

## Validation and review

| Check | Command or evidence | Actual result / revision checked |
| --- | --- | --- |
| Renumbering | `node --test test/bd-brief-migration.test.ts test/bd-brief-seam.test.ts test/bd-discovery.test.ts` in `apps/worker` | 13 passed, 7 skipped; `ab72238` |
| Root tests | `npm test` | 1348 passed; merged tree before commit `c4351db` |
| Web | `npm run typecheck`, `npm run build`, `npm test` in `apps/web` | clean; build and `check-dist` clean; 977 passed, 1 skipped; same tree |
| Worker | `npm run typecheck`, `npm test`, `npm run check:bundle` in `apps/worker` | clean; 441 passed, 8 skipped; bundle 5916 KiB; same tree |
| Reports, icons | the report and icon test commands in `CLAUDE.md` | 153 passed; 34 passed, 1 skipped; same tree |
| Booth tests | `node --test --test-concurrency=1 test/booth.test.ts test/booth-scripts.test.ts` in `apps/worker` | 42 passed, with a Japanese lead and a Japanese unlock page asserted; `c4351db` tree |
| Kiosk SPA | `node --import ./scripts/alias.mjs scripts/e2e-booth.mjs` against Vite on 5174 (mocked APIs) | 32 layout checks in four languages, no page errors; Japanese lead form inspected at 1366 px light and 768 px dark |
| Booth pages | `node scripts/booth-pages-check.mjs` in `apps/worker` | 20 page states in four languages at 1440 and 390 px, no page errors or CSP violations; Japanese unlock and leads pages inspected |

Not checked: a live model turn on a booth build; the deployed booth; the booth database.

## Remaining work and blockers

- Owner review of the Japanese consent wording (`booth.consent.*` in `apps/web/src/i18n/strings.json`). It is a draft, like the other three languages.
- Owner decisions: push `booth`, deploy the booth Worker.

## Integration and release

- Commits on `booth` (local only): the December commits through `ab72238`, and the merge `c4351db`, on top of `dfe8434`.
- Migration / compatibility: apply `0015_japanese_language.sql` to D1 `alichitect-booth` before deploying (`npm run d1:migrate:booth`). The deployed booth Worker still runs the 2026-12-02 code.
- Push: not pushed. Deployment: not deployed.
- Deploy from this worktree by hand, as `docs/DEPLOY.md` "The booth edition" describes: `deploy.ps1` runs `npm ci` through the `node_modules` junctions into the main checkout.
