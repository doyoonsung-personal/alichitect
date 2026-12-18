# Production workflow update and refreshed sample prompts

- Status is done for the workflow deployment and local sample checks.
- Coordinator is Codex desktop session `01a28334-fc4c-7e13-8cd7-7063fa59b9c3`. Updated 2026-12-18T02:54:14Z.
- Branch `updates/2026-12` in `C:/Users/mendo/ali_wt/updates-2026-12` publishes to `main`.
- The user requested immediate deployment of the [five workflow improvements](2026-12-18-ai-workflows.md), then refreshed sample inputs for both modes.

## Ownership and dependencies

| Owner | Outcome | Files | Dependency | State |
| --- | --- | --- | --- | --- |
| Coordinator | Production releases, English, Korean, Japanese and Chinese prompts, all hints, integration and checks | Landing examples, i18n strings and locales, landing styles, this report | Approved workflow update | Ready to release samples |
| Translation workers | Hindi, Bengali, Marathi, Telugu, Spanish, Portuguese, French, German, Russian, Indonesian, Vietnamese and Nigerian Pidgin | Temporary drafts only | New English prompts | Complete |

## Decisions and interfaces

- Keep the existing five categories and replay IDs per mode. The examples fill an editable input. Recorded replays still illustrate the related original scenarios.
- Replace all ten prompts and both input hints in every UI locale. The cloud prompts ask about failover, peak traffic, team permissions, policy evidence and migration. The AI prompts include approvals, exception handling and pilot measures where relevant.
- Let sample text wrap at its natural height. Remove the earlier evaluation and price annotations because those referred to the old briefs.
- No database, authentication, secret, model service or external retrieval changes in the sample update.

## Validation and review

| Check | Evidence | Result |
| --- | --- | --- |
| Workflow production release | [Test](https://github.com/doyoonsung-personal/alichitect/actions/runs/50212215890) and [Deploy](https://github.com/doyoonsung-personal/alichitect/actions/runs/50212219511) | Passed for `417829a`. No migrations pending. Worker version `1810fb0b-5079-4212-991f-f4ab55177767`. Public health returned success and anonymous requests reached sign-in |
| Sample changes | Web `npm test`, `npm run typecheck`, `npm run build` | 977 passed, one existing logo check skipped, typecheck and build passed |
| AI retrieval | Root `node --test packages/core/test/workflow-retrieval.test.ts packages/core/test/workflow-prompt.test.ts` | 28 tests passed. All 80 localized examples retrieve the intended pattern |
| Production build in Chrome | Vite preview with simulated health and local account endpoints | Both modes and all languages at 390, 800 and 1280 px. All 160 choices populated and focused the correct brief. No overflow or unintended submissions |

## Remaining work and blockers

- The sample release follows the commit containing this record. Verify both GitHub jobs and public health for that commit. Save the final release identifiers in shared task `T-20261218-alichitect-ai-release-samples`.
- No live model request or external native-speaker review was included. Signed-in production content requires an approved account.

## Integration and release

- Workflow changes deployed to [Architect](https://architect.alikorea-demo.com) from `417829a`. The production release supersedes the local-only status in the earlier implementation record.
- Sample changes are frontend-only. Existing sessions and recorded fixtures stay compatible.
- The temporary Chrome preview was shut down. Local synthetic screenshots are under `alichitect-1217-l10n/opus55-review/starters` in the system temporary directory. Keep unrelated research files out of the release.
