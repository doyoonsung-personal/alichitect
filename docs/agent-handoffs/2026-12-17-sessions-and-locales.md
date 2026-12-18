# Session recovery, PDF export and 16 interface languages

- Status: done
- Coordinator: Codex, T-20261217-alichitect-fixes-languages
- Updated: 2026-12-17T09:38:16Z
- Branch / checkout: `updates/2026-12` at `ab72238` plus local edits in `ali_wt/updates-2026-12`
- User scope: implement the session review, retire solution estimates and cover the top 15 left-to-right languages while retaining Korean.

## Ownership and dependencies

| Owner | Scope | Dependencies | State |
| --- | --- | --- | --- |
| Coordinator | Shared language registry, UI and server localization, catalogs, docs and integration | Web, API and PDF work | Verified |
| Web | Browser sessions, account handling, backup and import, workflow rendering | Verified account ID and versioned writes | Verified |
| API | Turn and proposal contracts, compact requests, report cache and MCP | Shared session memory and renderer | Verified |
| PDF | Browser downloads, diagram pagination, typography and renderer | Localized document strings and licensed fonts | Verified |

## Decisions and interfaces

- A hosted browser waits for identity before reading history. It separates account records, verifies again on resume and rejects stale writes. Use [the recovery guide](../SESSION-RECOVERY.md) for older unassigned archives. Access to the browser profile still permits direct access to its local data.
- The local PDF starts from the latest commit. The optional writer uses compact transport copies, keeps the latest exchange, and can fall back to the local PDF. Client reports omit raw history and use a neutral editable title. MCP uses the same title policy.
- Removed user-facing solution estimates from cloud, workflow, API, MCP, workshop and export paths. Keep historical rate fixtures and operational model accounting separate.
- The shared language registry is in `packages/core/src/languages.ts`. The UI selection sets reply and PDF defaults and follows account navigation. Translated strings are bundled locally. All languages read left to right.

## Validation and review

| Check | Evidence | Result |
| --- | --- | --- |
| Core, eval and server | Root `npm test` | 1,350 passed |
| Web | `npm test` from apps/web | 956 passed, 1 skipped |
| Worker | `npm test` from apps/worker | 399 passed, 8 skipped |
| Final language preference changes | Web account and controller tests, Worker route tests | 44 and 41 passed respectively |
| Production checks | Web and Worker typechecks, web build, Worker bundle dry run, `git diff --check` | Passed |
| Chrome | `apps/web/scripts/e2e-locales.mjs`, session storage and title scripts, workflow checks | 16 languages on landing and restored sessions at 390, 768, 1024 and 1440 pixels. Verified conflict and quota recovery in tests, identity failures, account switching, imports and language choice. |
| PDF | Export tests, local fixtures, rendered inspection and browser downloads | 16 language fixtures generated. Checked complex scripts, long Korean titles and dense diagrams. Bengali direct download made zero draft requests. Mocked draft failure allowed a local download. |

## Remaining work and blockers

- No implementation blockers. Machine-assisted translations have not been reviewed by native speakers. Catalog and previously authored text keep their source language. Disabled meeting brief and business case experiments remain disabled.
- Model and identity responses in browser checks were fixtures. No production data or live design model was used for validation.

## Integration and release

- Commits: none. Changes remain local. The separate main checkout and paused sync edits were left alone.
- Migration: no new database migration for this change. Existing branch prerequisites still apply. Unassigned hosted sessions require explicit recovery.
- Deployment: none.
- Local artifacts: build output stays in the ignored build directories. Test logs and synthetic screenshots are local temporary files.
