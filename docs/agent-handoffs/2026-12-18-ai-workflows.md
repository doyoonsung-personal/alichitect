# AI workflow diagrams, business review and model selection

- Status is done for local implementation and verification.
- Coordinator is Codex desktop session `01a28334-fc4c-7e13-8cd7-7063fa59b9c3`.
- Updated 2026-12-18T02:41:23Z.
- Branch `updates/2026-12` in `C:/Users/mendo/ali_wt/updates-2026-12`, based on `297a771`.
- The approved scope covers all five AI workflow improvements. The earlier production release is separate.

## Ownership and dependencies

| Owner | Outcome | Files and interfaces | Dependency | State |
| --- | --- | --- | --- | --- |
| Coordinator | Business and technical views, time comparison, summary persistence, prompt integration, UI navigation and regression checks | Core types, workflow and proposal prompts, workflow-value, llm, server request, web shell, workflow business files, canvas, i18n, sessions, export, browser harness and docs | Existing session and workflow types | Complete |
| Layout worker | Score completed diagrams, move labels, test layout and inspect session PDF output | Web reducer, workflow edges and layout-quality, workflow PDF tests | Existing routing and PDF renderer | Complete |
| Model worker | Check eligibility, task and tool support, exercise repairs and retained sessions | Core models, workflow-models, workflow-validate, eval, affected fixture, core and server tests | Local model table and previous committed workflow | Complete |
| Retrieval worker | Curate examples, implement selective matching, review integrated UI | Core workflow-references catalog, workflow-retrieval and tests | Starter briefs and offline fixtures | Complete |

## Decisions and interfaces

1. At commit the web app compares a stable layout with a rebuilt layout. It keeps previous anchors and deleted slots. Large graphs above 48 nodes or 72 edges skip extra scoring. Manual Tidy remains available. Label placement checks nearby lines as well as other labels and cards.
2. Workflow validation checks declared tasks, modalities, model lifecycle, region, function calling and tools. It suggests compatible choices for repairs. Unsupported saved selections remain visible with warnings where appropriate. The e-commerce fixture now uses a selectable vision model. A separate test exercises a retained retiring model.
3. A finished design with a valid summary opens in Business view. Older designs open on the diagram. The overview groups ordered steps, shows decision outcomes and exposes individual rationales, models and runtimes. Selecting a step switches to the diagram. The camera keeps the requested card visible through the first resize and routing pass.
4. The optional `done.value` object becomes `SessionMemory.workflowValue`. The five fields are `problem`, `change`, `owner`, `metric` and `safeguard`. All must be present. The parser bounds and normalizes them and rejects numeric characters, currency symbols and percent signs. A changed workflow without a replacement summary clears the previous one, including during repair. The direct PDF prints this proposal when available. AI-authored reports receive it as unverified context. The comparison uses cases per day multiplied by the difference in minutes per case, divided by sixty. Inputs start blank, survive view changes and cancelled turns, and stay out of storage, requests and reports.
5. New workflow briefs can retrieve up to two of 41 curated examples by independent topic and task cues. Weak matches and existing designs receive no example. Only curated fields enter the per-turn guidance. The backend builds the index lazily. The browser and standalone PDF renderer omit the example library. No new external service or vector database is required.

## Validation and review

| Check | Command or evidence | Result |
| --- | --- | --- |
| Core, eval and local server | Root `npm test` | 1,375 passed |
| Web | `apps/web` → `npm test` | 977 passed, one existing logo test skipped because its spike-specific Puppeteer dependency is absent |
| Worker | `apps/worker` → `npm test` | 405 passed, eight existing optional BD module cases skipped |
| Final targeted reruns | Workflow prompt, retrieval and turns, then canvas, workflows and controller | 45 core and 277 web tests passed after the last indexing and navigation adjustments |
| Type and build | Web and Worker `npm run typecheck`, web `npm run build`, Worker `npm run check:bundle` | Passed. 1,437 web files, 22.0 MiB, Worker bundle 7,226 KiB before gzip |
| Diagram measurements | `apps/web/src/workflow/layout-quality.test.ts` on 32 repaired workflows | 27 rebuilt layouts, 632 visible connections retained. Strict crossings fell from 420 to 80 with libavoid and 371 to 41 with the fallback router |
| Retrieval | `packages/core/test/workflow-retrieval.test.ts` | Five starter prompts in each of 16 languages, paraphrase and abstention cases passed. First match correct on 12 of 12 held-out briefs and abstained on 12 of 12 distractions |
| Browser | From `apps/web`, `node scripts/e2e-workflow-panel.mjs` with local Chrome and synthetic requests | 12 cases across 800, 920 and 1,150 px, English and Korean, light and dark. Checked overflow in all 16 languages, time comparison, cancellation, older sessions, panel and final-card visibility |
| PDF | Direct export of synthetic support-email workflows in English and Korean | Inspected rendered summaries, diagram and step reasons. Eight pages each. Corrected a long escalation label crossing two connectors |
| Repository | `git diff --check` | Passed |

## Remaining work and limitations

- No local implementation blocker remains. Tests used offline fixtures and mock responses. Live model quality, generated writing and real customer outcomes remain unverified. The new labels have functional checks in 16 locales. There was no separate native-speaker review of the additions.
- Mean diagram width rose about 11% in the layout probe. Some crossings remain. Labels can sit farther from their lines. The strict summary filter can also omit legitimate terms containing digits. Prose still needs review for unsupported claims. Keyword matching can miss uncommon terms.
- Before any later release, inspect the named changes and the current branch, check release authorization and follow `docs/DEPLOY.md`. Leave the unrelated `research/updates-2026-12` material alone.

## Integration and release

- No changes staged or committed. No push, production deployment, migration or live model request.
- Backward-compatible optional session metadata. The existing graph format and cloud catalog remain in place.
- Local browser and PDF checks have finished. Reproducible browser screenshots are in the temporary `alichitect-1217-l10n/opus55-review/biz05` directory. Sample English and Korean PDFs are in the temporary `ali-workflow-value-20261218/tmp/pdfs` directory. These local artifacts contain synthetic examples.
