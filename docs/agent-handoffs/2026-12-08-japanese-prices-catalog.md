# Task: Japanese support, prices by region, catalog refresh (December 2026)

- Status: review
- Coordinator / contact: Claude Code session `claude-code:win-hleo02ujodn:35292bdb` (shared brain task `T-20261208-alichitect-ja-catalog-regional-pricing`)
- Updated: 2026-12-09T00:50:00+09:00
- Branch / checkout: local branch `updates/2026-12` in `C:\Users\mendo\ali_wt\updates-2026-12`, cut from `8aa0a7e` (`origin/main`). Not pushed, not merged into `codex/business-case` or `main`.
- User scope: add Japanese as a fourth language with the reach of Korean and Chinese; add new Model Studio models; add new Alibaba Cloud products where needed; price by region where the estimator did not. Commit, push and deploy were not requested: the owner decides on merge, push and deploy.

## Ownership and dependencies

| Agent / session | Outcome | Files it edited | State |
| --- | --- | --- | --- |
| Codex job 0 (bootstrap) | `packages/core` and `apps/server` accept `ja` | core proposal and pricing contracts, server messages and validators, their tests | committed `0aed573` |
| Codex job 1, branch `u12/core-ja` | Japanese in model-facing logic: language detection, regions, say-line and residency checks, proposal grounding, session titles, eval, the two feature packages | `packages/core/src/{prompt,workflow-prompt,proposal-prompt,proposal,regions,constraints,validate,session-title,asks}.ts`, `eval/*`, `packages/bd-brief`, `packages/business-case` | committed `89e5e55`, merged `101721c` |
| Codex job 2, branch `u12/pricing` | regional infrastructure rates, placement-based rate selection, Model Studio prices by deployment scope, model catalog refresh | `packages/core/catalog/models.json`, new ECS and OSS snapshots, pricing and workflow-estimate sources, web cost and settings panels | committed `50da626`, merged `48c0d2d` |
| Codex job 3, branch `u12/web-ja` | Japanese in the web app | `apps/web/src` except `export`, the cost panels and pricing | committed `3214fef` |
| Codex job 4, branch `u12/pdf-ja` | Japanese PDF reports: font family, line breaking, tables | `apps/web/src/export`, `apps/web/scripts/export` | committed `28cd364` |
| Codex job 5, branch `u12/worker-ja` | Japanese in Worker pages, mail, MCP; the Japanese migration (written as `0014`, renumbered `0015` on 2026-12-09) | `apps/worker/src/pages`, mail, MCP, feature routes, `apps/worker/migrations/0015_japanese_language.sql`, docs | committed `de24509`, merged `2a909de` |
| Coordinator | product catalog refresh, merges, review fixes, Japanese string corrections, verification | `packages/core/catalog/{products,offerings}.json`, icon mapping, the integration edits, this record, `CLAUDE.md` | committed `dc6da98`, `4cd72c1`, `a35a131` and the docs commit that carries this record |

The verified source notes are in `research/updates-2026-12/` (`verified-models.md`, `verified-prices.md`, `verified-products.md`, `ja-glossary.md`, `ja-style.md`). Worker briefs, code maps and reports stayed in the main checkout (`C:\Users\mendo\ali_catalog\research\updates-2026-12\`) and are not committed.

## Decisions and interfaces

- Each surface adds `ja` to its own language union; there is no shared language module.
- Existing rate ids never change: saved estimates are recalculated from the registry and an unknown id rejects the saved pricing. `ecs-budget-rates.json` (price list 2.0.421) stays byte-identical; the new snapshots (`ecs-budget-rates-20261208.json` from price list 2.0.431, `oss-budget-rates-20261208.json`) carry new dated ids.
- Candidate regions come from the design's placement (region groups, region constraints, the workflow region); chat mentions count only when nothing is placed. A catalog-priced line whose rate belongs to another region than its deployment moves to that region's rate, or stays unpriced with a note, and a saved estimate with such a line is marked stale. In a design with several deployment regions a line keeps a rate that belongs to one of them, and a region named in a label counts only when the design deploys there.
- Model prices: `price` on a `models.json` entry is the International scope (Singapore). Optional `scopes.global` carries the Global price and its regions; `scopes.local` lists regions with an in-region scope at the International price. The batch discount applies only to International in Singapore.
- Four models are marked `retiring` with end of service 2027-03-01. They are left out of the model rows offered to new workflows; saved workflows may keep them.
- Netherlands (Amsterdam) `eu-west-3` is an open region (official Global Locations page). Riyadh `me-central-1` stays a partner region without rates. `us-southeast-1` (Atlanta) is in the price files but not on Global Locations and is left out.
- The model catalog lists Alibaba's own models; third-party models and the HappyOyster world models were not added. Products that could not be verified on alibabacloud.com (PolarDB Agentic Database among them) were not added.
- Japanese plays the English replay recording and reuses the English release-notice screenshots and logo.
- Any kana makes a reply Japanese; kanji-only text is still read as Chinese. The residency say-line checks are heuristics.
- The cloud system prompt budget went from 15.0k to 15.1k tokens; its hash is pinned in three tests.
- Migration number `0013` is reserved for the paused session-sync work and `0014` is the booth edition's lead table (branch `booth`). Japanese uses `0015`: it was renumbered on 2026-12-09, before any push or deploy, because tests leave migrations out by number prefix.

## Validation and review

| Check | Command or evidence | Actual result / revision checked |
| --- | --- | --- |
| Japanese strings | read-only Codex review of 1,365 drafted strings | 66 findings, 47 applied, 19 full stops on short status labels declined |
| Root tests | `npm test` | 1348 passed, 0 failed; `48c0d2d` plus the edits later committed as `a35a131` |
| Web | `npm run typecheck`, `npm run build`, `npm test` in `apps/web` | typecheck clean; build and `check-dist` clean (1406 files, 21.1 MiB); 942 passed, 1 skipped; same tree |
| Worker | `npm run typecheck`, `npm test`, `npm run check:bundle` in `apps/worker` | typecheck clean; 400 passed, 8 skipped; bundle check passed; same tree |
| Reports | `node --test --test-concurrency=1 packages/core/test/proposal.test.ts apps/server/test/proposal.test.ts apps/worker/test/proposal.test.ts` | 153 passed; same tree |
| Icons | `node --test "apps/web/scripts/icons/test/*.test.ts"` | 34 passed, 1 skipped; same tree |
| Rates | manifest test over the original snapshot; comparison of the two snapshots | all 602 original rows unchanged; the 265 prices both snapshots share are identical |
| Model prices | compared with `verified-models.md` and the pricing page data | match |
| Live Japanese design turn | local server and web app, Japanese prompt | Japanese requirements, say lines, questions, labels and session title |
| Live Japanese client report | headless run against `vite preview` of the build, `a35a131` tree | draft complete in Japanese; 7-page PDF with Noto Sans JP; no Chinese words in the text |
| Japanese Worker pages | screenshots over the in-memory test D1 | login, signup, forgot, account, keys, admin and changelog render in Japanese without horizontal overflow |

Not checked: a live Japanese evaluation run (one authored case only, `eval/cases/13-japanese.json`); an Alibaba-audience Japanese report; a Japanese workflow report with the price-basis line in the PDF (covered by tests, not by a live sample); production.

## Remaining work and blockers

- Owner decisions: merge `updates/2026-12` into the working branch, push, deploy.
- Known gaps: OSS has no verified rows for São Paulo and Amsterdam, and no ZRS price for Manila, Seoul and Mexico. Image and live-audio quantities are still not estimated. No Japanese replay recording, release-notice screenshots or eval case families.
- A long Japanese cover title can wrap with one character alone on its last line (seen with a 16-character title). Left as it is.
- Seen and left alone: the phone-width header of the Worker account pages shows a blank active tab (older than this work).
- In a worktree whose `node_modules` is a junction into another checkout, the Vite dev server serves the sliced font stylesheets as raw CSS and PDF export fails for every CJK language. Check PDF export there against `vite preview` of a build.

## Integration and release

- Commits on `updates/2026-12` (local only): `0aed573`, `3214fef`, `de24509`, `28cd364`, `2a909de`, `89e5e55`, `101721c`, `dc6da98`, `4cd72c1`, `50da626`, `48c0d2d`, `a35a131`, and the docs commit that carries this record.
- Migration / compatibility: `0015_japanese_language.sql` must be applied to D1 before the Worker is deployed. Saved estimates keep their rate ids.
- Push: not pushed. Deployment: not deployed.
- Local processes / artifacts: preview servers stopped. Worktrees `C:\Users\mendo\ali_wt\{updates-2026-12,u-core-ja,u-pricing,u-web,u-pdf,u-worker}`, each with `node_modules` junctions into the main checkout (unlink the junctions before removing a worktree; never delete them recursively). The main checkout's `.claude/launch.json` has three local preview configs (`updates-web`, `updates-server`, `updates-built`) that are not committed.
