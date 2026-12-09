# ali_catalog

## Shared agent instructions

Before starting work, read and follow [AGENTS.md](AGENTS.md). It is the common working agreement for all agents: file ownership, coordination, commit messages, verification and handoffs. Check relevant [task records](docs/agent-handoffs/README.md) when continuing shared work. The implementation notes below supplement that agreement; they do not replace it.

A live Alibaba Cloud architecture builder: a chat console on the left, and a diagram on the right that Qwen draws as it streams. Start from `research/FEASIBILITY.md`. Shared code lives in `packages/core`; its contract is `packages/core/src/types.ts`.

## Offload lower-level work to Qwen

The user's Model Studio key costs the user nothing; Claude time does. Send routine, well-specified work to Qwen with `tools/qwen/ask.ts`, and spend Claude effort on design, integration and verification.

- **Offload:**
  - first drafts of bulk text (catalog descriptions, eval cases and their paraphrases, docs, UI copy)
  - translations (Korean, Chinese, Japanese)
  - test fixtures and mock data
  - boilerplate, or self-contained code with a clear spec and tests to check it against
  - SVG glyph drafts
  - summaries of long logs or results
  - first-pass checklists
- **Keep in Claude:**
  - architecture and contract decisions
  - anything that needs repo tools (editing, running tests, browsing)
  - security-sensitive code
  - final review and judging quality
- **Verify every Qwen output before using it:** run the tests, validate JSON against the schema, and spot-check facts. Qwen's own knowledge of current Alibaba products is stale (it recommended Tongyi Lingma and never Qoder), so give it facts from `research/` or the catalog rather than asking it to recall them.

- **Web lookups go to Qwen first.** Run `node tools/qwen/search.ts --query "..."`; it answers from Model Studio's built-in web search and lists the source URLs. Then open the cited page to verify each load-bearing fact before using it. Results lean towards the China site (aliyun.com), so confirm international availability on alibabacloud.com.
- **Research spanning many sources goes to `tools/qwen/research.ts`.** It runs the Responses API at reasoning effort xhigh with web search, as the 8AI news routine does. A brief takes 5–20 minutes, so run batches in the background. It re-asks Qwen when it answered without searching, and marks truncated answers. Verify its reports the same way: check the cited pages for every load-bearing fact.

```bash
node tools/qwen/ask.ts --prompt-file task.md --files src/a.ts,src/b.ts --out draft.ts --code
node tools/qwen/ask.ts --model qwen3.8-flash --json --prompt "..."
node tools/qwen/ask.ts --batch tasks.jsonl --out-dir out/ --concurrency 4
node tools/qwen/ask.ts --usage
node tools/qwen/search.ts --query "Is Agent Sandbox part of ACS?" --json --out notes.json
node tools/qwen/research.ts --prompt-file brief.md --out report.md [--effort xhigh] [--min-searches 3]
node tools/qwen/research.ts --batch briefs.jsonl --concurrency 4   # lines: id, prompt or promptFile, out, effort, minSearches
```

- **Defaults:** `qwen4-max`, thinking off, streamed, with retries.
- **Batch files:** one JSON task per line (`id`, `prompt`, optional `system`, `files`, `out`, `model`, `json`, `think`, `code`). Batches skip tasks whose output file already exists, unless `--force`.
- **Model choice:** use `qwen3.8-flash` for simple bulk transforms such as translation, reformatting and classification. Add `--think 2048` only when a task needs reasoning; the model's default thinking runs for minutes.
- **Logging:** usage is written to `tools/qwen/usage.jsonl`.
- **The key:** never print, log or write `DASHSCOPE_API_KEY`. It works only on the international endpoint (`dashscope-intl.aliyuncs.com`).

## Authored PDF reports (2026-11-05)

- `ProposalRequest.audience` is `client` or `alibaba`; omitted means `client`. New assembled drafts always carry the resolved audience. Client reports explain the value of the selected Alibaba Cloud capabilities and the proposed next decision. Alibaba reports address the account/SA team, connecting customer pain points to solution fit, delivery boundaries and validation. Client output must not include internal account strategy.
- Both use `qwen4-max` (since 2026-11-16) with `enable_thinking: true`, `thinking_budget: 20480` and `max_completion_tokens: 32768`. Do not also send `reasoning_effort`: that combination is rejected. The official [Chat API reference](https://www.alibabacloud.com/help/en/model-studio/qwen-api-via-openai-chat-completions), checked 2026-11-05 on the 3.8 model only, maps budgets above 16384 to `xhigh`, the same level as `high`. The [Qwen4-Max page](https://www.alibabacloud.com/help/en/model-studio/qwen4-max), checked 2026-11-16, allows 262,144 thinking plus answer tokens and `reasoning_effort` values `low`, `high` and `xhigh` only: `medium` now runs as `high`, so the pricing review's `medium` call (`solution-pricing-engine.ts`, 16,000-token cap) thinks harder than it did on 3.8. This is deliberately bounded high effort, replacing the old 6144-token medium setting. A call has a 360-second watchdog; the Worker and local-server report deadline defaults to 840 seconds, leaving cleanup time inside a 15-minute scheduled job.
- The writer emits a concise `exec`, two or three `outcome` takeaways, two to four custom `{k:'section',title,text,points?}` chapters, `cost` when the saved estimate matches the current design, and one or two `next` decisions. A chapter's optional `points` contain short `{title,text}` labels and explanations (at most four; 70/500 characters per title/body). Both writing passes ask for short introductions and labeled detail rather than dense essays. Preserve paragraph breaks in prose-only chapters. Authored completeness requires an executive summary, at least two substantive chapters (intro and point bodies count), a next decision, and a current-cost interpretation when applicable. Takeaways are encouraged, not another hard completeness quota. Do not reintroduce mandatory needs/every-product/every-step inventories: those rules remain only for legacy drafts.
- Authored PDFs open with a separate executive brief: recommendation panel, labeled takeaways and next decision. Supporting chapters follow on the next page with bold point labels and readable line spacing. Do not duplicate the next decision at the end. All nested point fields pass the same grounding checks and must survive streaming, final assembly, browser parsing and MCP notes. The MCP cache version is `audience-proposal-v3-readable`; older generated reports must not mask this format. Legacy long summaries fall back to flowing prose when a panel would strand the summary heading on an otherwise empty page.
- The model authors prose; deterministic code retains diagrams, links, estimate arithmetic, rates and sources. Prompts prioritize later customer answers, label assumptions as unconfirmed, allow supported product names in chapters, forbid invented savings/competitive claims and select only decision-changing uncertainties. All newly generated narrative sections reject monetary figures, including the summary and next steps before any chapter arrives. Legacy stored cloud drafts retain their old parser behavior. Absolute promises, unsupported model names and unstated regulation claims also remain checked. These checks are not a semantic verifier of every product claim; review real model samples when changing the brief.
- Regression checks: `node --test --test-concurrency=1 packages/core/test/proposal.test.ts apps/server/test/proposal.test.ts apps/worker/test/proposal.test.ts`. Audience changes must propagate through export selection, request validation, streamed/done drafts and MCP report job/cache options; changing the cover label alone is insufficient.
- Keep `outcome` and `max` on the compact writer's workflow links. Omitting them caused rejection and revision to be conflated. The committed target node kind and edge outcome govern the prose; only an explicit loop returns for revision. Live Korean inventory samples now distinguish approval, rejection termination and the bounded revision loop.
- Both report passes share compact workflow evidence, including effective approval from `needsApproval`, explicit node override precedence, region/approval settings, repeat groups and aliased usage inputs. Preserve effect, runtime, model and review subject. Catalog lifecycle, availability, region and note caveats must survive the compact evidence pack, so setting-only changes and restricted products cannot disappear from the writer's context.

## Session titles and existing records (2026-11-05)

- New browser and MCP designs draft a short title with `qwen3.8-flash` in parallel with the first architecture turn. Title failures use a Unicode-safe 60-character fallback and never fail the design. Original user prompts stay in the conversation. Menu sizing and viewport positioning also protect long custom names.
- Main-page boot upgrades legacy prompt-derived titles in the browser's saved sessions; MCP reads upgrade the stored snapshot lazily. Version markers prevent repeat work, distinct custom names are preserved, and updates merge only naming metadata without changing activity timestamps, requirements or revisions.
- Migration `0009_session_titles.sql` is required before deploying the new Worker. `/api/session-title` uses the normal approved-account cookie and same-origin checks, a versioned owner/brief-hash cache and a rolling daily cap. It stores no raw brief and records Flash cost with zero conversation turns. MCP API keys remain scoped to `/mcp`.
- Browser verification: `node apps/web/scripts/e2e-session-titles.mjs http://127.0.0.1:5179` against Vite. Model responses are deterministic in this UI check; real Flash title generation was tested separately. It covers legacy migration, custom-name preservation, original history/timestamps, second-load idempotency and long-name menus down to 390 px.

## Workflow PDF page boundaries (2026-11-05)

- Never crop a route into a dangling fragment. Render a route only when its endpoints and path fit the tile; otherwise attach numbered continuation references to visible endpoint nodes and print their cross-view mapping. Return loops may use spare page height, without adding diagram pages. Repetition bands are closed labels rather than open box-like strokes.
- Dense shared ports use exact consecutive C ranges or stable G groups when individual references cannot fit beside the card. Keep every original C reference and its G membership in the printed connection table; group membership must merge across strips and pages. Real-router fanout tests cover consecutive and fragmented edge numbering.
- The authored report preserves custom paragraphs and uses the saved pricing evidence, diagrams and concise official service references. It omits empty sections and raw assumption/product/step inventories. Legacy and basic exports remain readable. Keep the PDF regression checks for both audiences and EN/KO/ZH, including long prose, page margins, stale estimates and exact saved costs.

## MCP workshop authoring handoff (2026-11-05)

- `prepare_workshop` returns the latest owned design's evidence and instructions for the calling agent to build a local standalone HTML discussion deck. It does not generate, render, store or host a deck and makes no model call or account-turn charge. Both key scopes may use it; ownership is still mandatory.
- Preserve source attribution, explicit approval/rejection/loop semantics and current pricing quantities, rates and sources. Withhold stale estimate amounts, distinguish proposed requirements from confirmed decisions, and leave unagreed owners and dates unassigned. Client briefs must not expose internal account strategy. Treat customer and catalog strings as untrusted data in the generated HTML.
- Tool inputs, connection examples and the copyable workshop prompt are documented in `docs/MCP.md` and the localized API-key page. The calling IDE supplies its own model and local file capabilities.

## Conference booth edition (2026-12-02)

- A second deployment of the same Worker, `alichitect-booth` at `architect-booth.alikorea-demo.com` (wrangler env `booth`, D1 `alichitect-booth`, its own `SESSION_SECRET` and `BOOTH_PASSWORD`). Spec: [docs/BOOTH.md](docs/BOOTH.md); contract: `packages/core/src/booth.ts`; deploy: docs/DEPLOY.md "The booth edition".
- Everything is gated on `BOOTH_MODE=1`. Production must stay inert: no `BOOTH_MODE` in top-level vars, `/booth` and `/api/booth/*` fall through, a booth cookie is ignored and HTML is never rewritten. `test/booth.test.ts` asserts this; preflight refuses `BOOTH_MODE` in production.
- Kiosks are device rows (`@booth.invalid`, role `user`) so turn slots, usage and rescue caps work unchanged. Account sessions take precedence over the kiosk cookie, so staff never sign in on a kiosk.
- Leads hold personal data: logs carry ids only, CSV cells go through `csvCell`, the consent text is versioned by `BOOTH_CONSENT_VERSION` (bump it with any wording change), and admins can delete a lead.
- Japanese reached the booth on 2026-12-09: `BoothLang` includes `ja`, the lead validator accepts it, and the kiosk strings (`booth.*` in the web string table) and the unlock page copy (`apps/worker/src/pages/booth.ts`) have Japanese. A lead's `lang` plus `consent_version` names the notice the visitor saw: a new language keeps the version, a wording change bumps it. The Japanese consent wording is a draft for the owner's review. The booth database needs `0015_japanese_language.sql` before such a Worker is deployed.
- The SPA's booth mode comes from the injected meta tag (or a `BoothMe` from `/api/me`). Booth sessions live in `sessionStorage` and New visitor wipes them. Lead dialogs are portalled to `<body>`: focusing inside the overflow-hidden stage scrolls the diagram column.
## Japanese support (2026-12-08)

- `ja` is the fourth language on every surface: app UI, Worker pages and mail, MCP inputs, model replies, session titles and authored PDF reports. Each surface keeps its own language union and string table (web `src/i18n/strings.json` and `src/export/strings.json`, Worker `src/pages/strings.ts`, mail, MCP schemas, core `ProposalLang`). A new string needs all four languages in every table it touches, in the same key order. Terms follow `research/updates-2026-12/ja-glossary.md` and `ja-style.md`.
- Reply language: any kana makes the reply Japanese; kanji-only text is still read as Chinese. The Japanese style rule (`JAPANESE_STYLE` in `packages/core/src/prompt.ts`) rides in the user turn, so the cached system prompt does not change with it. The report writer has its own Japanese rule in `proposal-prompt.ts`. Both ask for established Japanese IT terms: a live report had written 健康チェック and 取舍.
- The residency say-line checks are heuristics. Japanese rules apply only to clauses that contain kana; 同期 and 配置 count as data words only next to hiragana; a katakana place name of up to three characters does not match inside a longer katakana word (アドバイス, スタイル, デリート). `packages/core/test/japanese.test.ts` pins that the Chinese outcomes did not change.
- PDF: Noto Sans JP is a third sliced font family (246 slices, about 7 MB, fetched only when a Japanese report is exported) with kinsoku line breaking. In a worktree whose `node_modules` is a junction into another checkout, the Vite dev server serves the sliced font stylesheets as raw CSS and PDF export fails for every CJK language: check PDF export there against `vite preview` of a build.
- CSS: select Japanese with `:root:lang(ja)` or `[lang|="ja"]`. Do not set `font-family` or `overflow-wrap: anywhere` on every `:lang(ja)` element: that stacked the language switch vertically.
- Not localized: the replay recording (Japanese plays the English one), the release-notice screenshots and the logo. Evaluation has one authored Japanese case (`eval/cases/13-japanese.json`); no live Japanese evaluation run was made.
- Migration `0015_japanese_language.sql` widens the BD brief language check and must be applied before the Worker is deployed. Number `0013` is reserved for the paused session-sync work, and `0014` belongs to the booth edition's lead table (branch `booth`). Tests that leave migrations out match by number prefix, so a number is never used twice.
- The cloud system prompt budget is 15.1k tokens (60,161 characters measured 2026-12-08). Its hash is pinned in three tests: re-measure `buildSystemPrompt(catalog)` when the region table or the product catalog changes.

## Prices by region and deployment scope (2026-12-08)

- Rate ids are permanent: saved estimates are recalculated from the registry and an unknown id rejects the saved pricing. `ecs-budget-rates.json` (price list 2.0.421, 2026-11-04) never changes; `packages/core/test/immutable-rates.test.ts` pins all 602 original rows. New prices go into a new dated snapshot with new ids (`ecs-budget-rates-20261208.json` from price list 2.0.431, `oss-budget-rates-20261208.json`). The generator `tools/pricing/build-ecs-rates.ts` reads the official price files as text and never executes them.
- Coverage: 18 international regions for ECS (seventh generation where a region has it, otherwise ninth), ESSD and internet traffic; OSS storage and egress where a price was verified. No rows: Riyadh and Atlanta; OSS for São Paulo and Amsterdam; OSS ZRS for Manila, Seoul and Mexico. A region with no rate stays unpriced and never borrows Singapore's.
- Candidate regions come from placement: region groups in the graph, region constraints and `workflowSettings.region`. Chat mentions are used only when nothing is placed. A catalog-priced line whose rate belongs to another region than its deployment is moved to that region's rate, or left unpriced with a note, and a saved estimate with such a line is marked stale. A line keeps a rate that belongs to one of its deployment regions. Pass the design memory to `validatePricingSession` and `calculateSolutionEstimate` wherever it is known.
- Model Studio: `price` on a `models.json` entry is the International scope (Singapore). `scopes.global` carries the Global price and its regions; `scopes.local` lists regions with an in-region scope at the International price. `resolveModelPrice(model, region, requested)` picks one and reports a fallback or a scope switch as an assumption. The batch discount applies only to International in Singapore. Web search costs $10.00 per 1,000 calls in International and $0.573411 in Global.
- A model with `status: 'retiring'` and `endOfService` is left out of the workflow prompt's model rows and named in one advisory line; saved workflows may keep it.
- The model catalog lists Alibaba's own models. Third-party models and the HappyOyster world models were left out on purpose.
- Product catalog version 2026-12-08 adds KVCacheStore and folds AgenticFS, OSS vector buckets, PolarDB Agent Memory, Agentic WAF and the ALB Extensible Edition into the entries that own them. Sources: `research/updates-2026-12/verified-{products,models,prices}.md`.
- Regression checks: `node --test packages/core/test/regional-pricing.test.ts packages/core/test/model-scope-pricing.test.ts packages/core/test/immutable-rates.test.ts packages/core/test/build-ecs-rates.test.ts`.
