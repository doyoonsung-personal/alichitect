# Explain design choices in the primary online PDF proposal

- Status is done for implementation. Production release requested.
- Coordinator is Codex for Alichitect.
- Updated 2026-12-19T08:51:44Z
- Branch `updates/2026-12`
- Scope includes AI 제안서 as the primary online export, separate explanations of the two exports and the reasoning behind the architecture.

## Ownership and dependencies

| Owner | Outcome | Files | Dependency | State |
| --- | --- | --- | --- | --- |
| Coordinator | Export actions and hints, writer checks and continuation, cache, PDF spacing, tests and documentation | `apps/web/src/export`, `apps/web/scripts`, `apps/worker`, `packages/core`, README and CLAUDE | Existing Qwen writer and PDF renderer | Done |
| release_sanity | Diagram evidence and tests | `packages/core/{src/proposal-structure.ts,test/proposal-structure.test.ts}` | Saved graph and workflow | Done |
| ai_value_review | Localized hints and synthetic sample | `apps/web/src/export/locales.json` and temporary files | Main language strings and renderer | Done |
| workflow_layout_review | Browser checks | `apps/web/scripts/export/e2e-*.mjs`, `apps/web/scripts/theme-qa.mjs` | Mocked endpoints and local Chrome | Done |

## Decisions and interfaces

- Online Enter selects the AI proposal. The session download remains local in all modes. It is primary offline and in replay. Daily-limit accounts see that the hosted writer uses one request or two if the backup is used. No quota or model change.
- The author and continuation share all valid diagram connections, attachment details and placements. The opening supporting chapter explains decisions using distinct references. Combined designs require a cloud and a workflow reference. A missing explanation uses the existing continuation opportunity. The current web and MCP callers select an audience, so inventory lines cannot replace this chapter.
- A validated decision becomes a labeled point with the reasoning and trade-off. The saved and streamed format stays compatible. Older inventory drafts remain readable. Reference membership checks cannot determine whether every inference is correct.
- The MCP export cache now uses `audience-proposal-v5-design-rationale`. Prior links remain valid. No migration. Measured spacing keeps the sample’s 18 documentation links on one sheet.

## Validation and review

| Check | How to reproduce | Result on the local changes over `81796c3` |
| --- | --- | --- |
| Core, local server and eval | Root `npm test` | 1,385 passed |
| Web | `apps/web` with `npm test`, `npm run typecheck` and `npm run build` | 978 passed, one pre-existing Chrome logo check skipped because the separate canvas dependency is absent. Typecheck and build passed. |
| Worker | `apps/worker` with `npm test`, `npm run typecheck` and `npm run check:bundle` after the web build | 406 passed, eight existing optional feature tests skipped. Korean MCP fixture stores an authored chapter and checks quota and access. Typecheck and bundle passed. |
| Browser | In `apps/web` run `node --import ./scripts/alias.mjs` with `scripts/e2e-locales.mjs`, `scripts/export/e2e-overlay.mjs --behaviour-only`, `scripts/export/e2e-browser.mjs` and `scripts/theme-qa.mjs` against local previews | All 16 languages at 390, 768, 1024 and 1440 px. Live Enter made one simulated writer call. Direct downloads made zero in live, offline and replay. English and Korean replay PDFs passed. All 24 theme checks passed. |
| Synthetic sample | Local example generated with the app renderer and the residency fixture | Handwritten sample on the residency fixture. Parser, PDF inspection, extracted text and visual review passed. Six pages. The new reference regression failed before the fix with 17 of 18 links and now passes. |

## Remaining work and blockers

The change is verified locally with synthetic data and model streams. Live Qwen prose quality is unverified.

## Integration and release

- Base revision is `81796c3`. The production target is `main` via the Deploy workflow. No migration is required.
- Use the [production workflow history](https://github.com/doyoonsung-personal/alichitect/actions/workflows/deploy.yml) to check the deployed revision and health check. The illustrative sample and screenshots were local test artifacts.
