# Architecture Builder language review

Claude Opus 5.5 reviewed **15,696 localized entries across 16 languages**. After checking its suggestions against the interface and the export code, we changed **2,055 original entries**. This was an AI language review. Human native speakers have yet to sign off.

- **Status** · Completed locally on 2026-12-17T10:29:41Z.
- **Coordinator** · Codex, task `T-20261217-alichitect-opus-locales`.
- **Checkout** · `ali_wt/updates-2026-12`, branch `updates/2026-12`, based on `ab72238` with local changes.
- **Scope** · The 15 left-to-right languages plus Korean from the [session and language update](2026-12-17-sessions-and-locales.md). The static catalogs cover the app, diagrams, sample briefs, account pages, server messages and PDF exports. Previously saved session text, live model responses, product catalog descriptions and disabled experiments were outside the review.

## Review by language

Opus supplied 1,787 initial suggestions. The changes below include follow-up edits for shared terms, grammatical forms and the actual behavior of controls. Each changed original value counts once. When a label split into singular and plural forms, we compared its old value with the new plural form. Extra forms are excluded from the changed total.

| Language | Reviewed | Initial suggestions | Changed | Before | After |
| --- | ---: | ---: | ---: | --- | --- |
| English | 981 | 41 | 63 | Held | Met |
| Korean | 981 | 45 | 64 | 다이어그램 그리기 | 아키텍처 그리기 |
| Simplified Chinese | 981 | 45 | 86 | 文档 AI | 基于文档的 AI |
| Japanese | 981 | 23 | 45 | 実行環境を表示 | デプロイ構成図を作成 |
| Hindi | 981 | 129 | 142 | सुरक्षित | पूरी हुई |
| Spanish | 981 | 161 | 177 | Desfijar | Desanclar |
| French | 981 | 107 | 124 | Déplier les détails | Replier les détails |
| Bengali | 981 | 173 | 188 | হেল্ড (Maintained) | পূরণ হয়েছে |
| Portuguese | 981 | 95 | 104 | Detalhes da seção | Recolher detalhes |
| Indonesian | 981 | 99 | 121 | Replay | Putar ulang |
| Russian | 981 | 191 | 177 | Стоп | Остановить |
| German | 981 | 139 | 155 | Details ausklappen | Details einklappen |
| Nigerian Pidgin | 981 | 106 | 128 | Held | E don meet |
| Marathi | 981 | 207 | 220 | तपशील दाखवा | तपशील लपवा |
| Vietnamese | 981 | 94 | 113 | Đã sửa trước khi xác nhận | Đã sửa trước khi lưu |
| Telugu | 981 | 132 | 148 | పాల్గొనబడింది | నెరవేరింది |
| **Total** | **15,696** | **1,787** | **2,055** | | |

## Ownership and dependencies

| Reviewer | Work | Result |
| --- | --- | --- |
| Claude Opus 5.5 | One review per language and follow-ups for ambiguous labels and counts | All 16 initial runs reported `claude-opus-5-5` and 981 entries each. Only static strings and context were supplied. |
| Codex reviewers | Second pass on proposed changes grouped by language | Checked meaning, placeholders, terminology and consistency. The coordinator handled English. |
| Codex integrator | Catalogs, examples, counts, UI and PDF behavior | Applied checked edits and validated the integrated checkout. |

## Decisions and interfaces

- In the workflow editor, the expanded state now offers to hide details. Several translations had the actions reversed. Linked steps are described as steps, avoiding the implication that users uploaded files.
- Drawing a deployment starts a new design request. The button text describes drawing or creating a diagram. It does not deploy resources.
- The requirement state is consistent between the app and the report. PDF summaries use the same translated product, connection and revision counts as the app. Singular templates preserve the actual number, and Russian has a separate form for counts such as 2 and 22.
- A new AI proposal counts against the daily design limit. Preparing a workshop uses no turn. The setup instructions now use the quota terms shown on the account page.
- The Indonesian language code `id` had displaced stable IDs on ten examples. `exampleId` now drives selection, while `id` holds the Indonesian text.
- Language-specific product naming follows the existing UI for each locale. A future human review should confirm regional brand preferences and formality, especially for enterprise sales copy.

## Validation and review

| Check | Result |
| --- | --- |
| Catalog integrity | Re-extracted 983 entries per language from 14 files and matched all 15,728 values against the final edits. Checked placeholders and tool names. The 15 Russian extra forms have separate parity tests. |
| Root `npm test` | 1,350 passed. |
| Web `npm test` | 965 passed, one skipped. The logo test depends on a separate Puppeteer installation. |
| Worker `npm test` | 400 passed, eight skipped for disabled business development features. |
| Web export regression | After adding font coverage, the focused `src/export/strings.test.ts` run passed all 33 tests, including all 179 labels per language. |
| Build | Web and Worker typechecks, web production build, Worker bundle check and `git diff --check` passed. The bundle checker reported a duplicate `axisIndex` key in the installed fontkit dependency. |
| Browser | `apps/web/scripts/e2e-locales.mjs` passed on the landing page and a restored session at 390, 768, 1024 and 1440 px in every language. Account and health responses were local fixtures. |
| Export | Generated 16 session PDFs and 16 workflow PDFs locally. Checked titles and page counts. Workflow text stayed inside page bounds. Inspected the rendered covers and summaries for Bengali, Korean and Russian. |

## Remaining work and blockers

No blocker remains for the requested model review. Human review is still appropriate before claiming native-speaker approval. Bengali displays correctly in the samples and the PDF includes logical Unicode text. PyMuPDF found the title by search, while PDF.js extracted some shaped characters out of order. Copying and searching can vary by viewer.

## Integration and release

The changes are local and uncommitted. No deployment or database migration took place. Test logs and synthetic examples are in a temporary folder outside the checkout. No credentials or customer sessions were included in the review inputs.
