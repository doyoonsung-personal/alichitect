# Task: Apply the December 2026 updates to the booth edition

- Status: review
- Coordinator / contact: Claude Code session `claude-code:win-hleo02ujodn:35292bdb` (shared brain task `T-20261209-alichitect-booth-updates`)
- Updated: 2026-12-09T16:45:00+09:00
- Branch / checkout: branch `booth`, worktree `C:\Users\mendo\ali_wt\booth`. Pushed to `origin/booth` on 2026-12-09, the branch's first push.
- User scope: apply the December updates (Japanese, the model and product catalog refresh, prices by deployment region) to the booth edition. The owner then asked for the booth deploy ("Deploy booth") and, after it, for the branch to be pushed ("Push booth"), both on 2026-12-09.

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
| Pre-deploy | web `npm run build`; `node scripts/preflight.ts -Env booth`; `npm test` and `npm run check:bundle` in `apps/worker`; `npx wrangler deploy --env booth --dry-run` | build and `check-dist` clean; "ready for booth"; 442 passed, 8 skipped; bundle 5916 KiB; dry run binds D1 `alichitect-booth`, `BOOTH_MODE` 1 and the booth origin; clean tree at `ac87dac` |
| Booth database | `npx wrangler d1 migrations apply alichitect-booth --remote --env booth`, then counts and `sqlite_master` | only `0015` was pending; 20 commands applied; no migrations left, no `bd_m15_*` tables left, the scrub trigger is back, `bd_briefs` accepts `ja`; 0 leads and 0 brief rows before and after |
| Live booth, locked device | `curl` and headless Chrome against `https://architect-booth.alikorea-demo.com` after the deploy | `/api/health` `{"ok":true}`; `/` redirects to `/booth`; the unlock page renders in EN, KO, ZH and JA with the four-language switch, no page errors, no overflow at 1366 and 768 px; `/account`, `/admin`, `/admin/leads` redirect to `/booth`, `/mcp` is 404, `/api/booth/leads` is 401 |

Not checked: anything behind the unlock. The booth password is not available to agents, so no kiosk was unlocked on the live booth: the Japanese kiosk screens, a live model turn and a test lead on the deployed build are the owner's check. Locked devices cannot fetch the app bundle (it redirects to `/booth`); the uploaded build was confirmed to hold the Japanese kiosk strings.

## Remaining work and blockers

- Owner check on a kiosk: unlock, pick Japanese, run one use case, submit and delete a test lead.
- Kiosks that were open before the deploy keep the old app until the page is reloaded.
- Owner review of the Japanese consent wording (`booth.consent.*` in `apps/web/src/i18n/strings.json`). It is a draft, like the other three languages, and it is now live for visitors who pick Japanese.
- The `updates/2026-12` commits are on the remote only as part of `booth`. Merging them into the main line and deploying production is still the owner's decision.

## Integration and release

- Commits on `booth`: the December commits through `ab72238`, and the merge `c4351db`, on top of `dfe8434`.
- Migration: `0015_japanese_language.sql` applied to D1 `alichitect-booth` on 2026-12-09T07:17Z.
- Push: `booth` pushed to `origin/booth` on 2026-12-09. A push runs the test workflow only; it deploys nothing.
- Deployment: booth Worker `alichitect-booth` deployed by hand from this worktree on 2026-12-09T07:18:33Z, version `5f30695f-eed2-46df-8dbf-8e048bfb6c2f`, built from `ac87dac`. Secrets were not touched. Production (`architect.alikorea-demo.com`) was not touched.
- Rollback: the previous Worker version is `dbfd5673-ac20-4d12-ad39-c6d2ef8b964e` (2026-12-02); `npx wrangler rollback <version-id> --env booth`. It does not need the migration reversed: the older code works with the widened language check. A D1 time-travel bookmark was taken before the migration; it is in the shared brain task note.
- Later deploys from this worktree go by hand, as `docs/DEPLOY.md` "The booth edition" describes: `deploy.ps1` runs `npm ci` through the `node_modules` junctions into the main checkout.
