# src/export

**Generate AI proposal** is the primary action in live sessions. Submitting the title or customer field starts the writer. The browser sends a compact copy of the design to `POST /api/proposal`. If the server is busy with the previous turn, the browser retries twice. A failed draft offers an explicit choice to save the session PDF.

**Download session PDF** renders the committed session in the browser without a writing request. It is the primary action offline and in replay. The app must have access to the session and any required font files. A hosted account that needs revalidation must reconnect first.

## What is in the PDF

An authored handoff opens with the executive recommendation, the material trade-offs and the next decision. For a drawn design, the first supporting chapter traces the design choices back to the customer’s priorities and identifies trade-offs and checks. Each choice cites a saved connection, attachment, placement or workflow role during writing. The server maps the explanation and trade-off to a labeled point, keeping internal references out of the public format. The report includes diagrams and relevant component details. The client edition omits the console log, revision history and generated assumption questionnaires. Connections and diagrams appear only when there is content.

The basic version (no narrative):

1. **Cover**: Alibaba Cloud logo (English or Chinese file from `public/brand`), the title (a neutral default, editable in the dialog), the customer (optional), a ruled title block (date, revisions, products, catalog date), "Prepared with Architecture Builder" and the AI-generated line.
2. **Summary**: the latest committed revision's narration, pinned requirements with their state, constraints (pinned regions, ruled-out products), assumptions with their alternative, open questions.
3. **Architecture diagram**: landscape, with the legend. Vector. A4; a diagram that would have to shrink below 0.62 moves to an A3 sheet. Larger diagrams add a numbered overview and overlapping A3 detail sheets.
4. **Components**: one entry per product: official icon, name, label, "Role in this design" (the node's why), "What it does" (catalog purpose), lifecycle and availability note, and a clickable link to the catalog's `docs`. A product without one says "Documentation link not yet available"; a URL is never invented.
5. **Recommendations** (product-need answers only): fit, why, link.
6. **Connections**: from, to, what it carries, type.
7. **Revision history** (internal session PDF only): each ask and its change set, with the console's marks.

Every page has "Page n of N" and "Catalog checked <date>". File name: `<title>-architecture-proposal-<yyyy-mm-dd>.pdf`, safe on Windows.

## How it is built

| File | Job |
|---|---|
| `model.ts` | Pure. Session, drawn graph and catalog to `ProposalModel`. Reuses the panel model, the console's change lines and requirement states, and the canvas's caution text. |
| `diagram.ts`, `svg.ts` | The diagram as SVG from the canvas's own scene (`buildScene`), routes (`planEdges` plus libavoid, channel router as fallback) and edge drawing model (`drawEdges`). Cards, frames, badges, edges, labels and the official icons are paths and text. |
| `fonts.ts`, `woff.ts`, `fonts-web.ts`, `fonts-node.ts` | Noto Sans KR, SC and JP (SIL OFL 1.1) from the pinned `@fontsource` packages. Han glyph forms follow the document language: KO → KR, ZH → SC, JA → JP. Hangul and kana use their native families inside mixed-language documents. Missing glyphs walk an ordered fallback list (JP → SC → KR for Japanese). The supplemental faces come from @fontsource/noto-sans-devanagari 5.3.2, noto-sans-bengali 5.3.1, hind-guntur 5.3.1 and noto-sans 5.3.1, with the licenses under `fonts/`. Only required unicode-range WOFF slices are loaded; pdfkit embeds only glyphs drawn. Latin uses 400/500/700; CJK uses 400/700, with medium mapped to regular. WOFF is inflated with `DecompressionStream`; WOFF2 is not used because pdfkit's subsetter garbles a woff2-decoded face. |
| `typeset.ts` | Line breaking for Latin, Korean (at spaces), Chinese (between characters, with punctuation rules) and Japanese (kinsoku), and drawing one text call per font face. Japanese prohibited-start/end characters and voiced kana sequences stay together, including during long-token splitting; the other languages keep their existing wrapping path. |
| `pdf.ts` | The pages. Runs twice: a dry pass on `stub.ts` lets the font set learn which glyphs are needed, then the real pass. |
| `generate.ts` | The pipeline. `browser.ts` is the browser end (Vite font source, libavoid worker, logo fetch, download) and is loaded with `import()` on the first click, so none of this is in the app's first load. |
| `worker.ts` | Renders private MCP proposals from a pinned revision and a saved final draft. The scheduled writer processes queued requests. The Worker uses the same fonts and logo through its static assets binding. |
| `ExportButton.tsx`, `export.css` | The header control and its small dialog; it runs the draft, the overlay and the layout. |
| `draft-client.ts` | `POST /api/proposal`: builds the `ProposalRequest`, reads the NDJSON `ProposalEvent`s with the turn client's line reader, and ends in the `ProposalDraft` or a typed `DraftError` (fatal with the server's message, unavailable, network, incomplete, aborted). |
| `draft-flow.ts` | Pure: the overlay's state machine (steps from the sections that arrived, the calm latest line, the quiet slow note, failure, the basic version). |
| `DraftOverlay.tsx`, `overlay.css` | The modal overlay that draws it: steps, elapsed time, latest line, Stop; on failure, Download basic version, Try again and Close. The workspace is inert behind it. |
| `strings.json`, `strings.ts`, `workflow-strings.json` | The document's words in all supported languages, with the additional translations in locales.json and workflow-locales.json. Japanese follows `research/updates-2026-12/ja-style.md` and `ja-glossary.md`; key and placeholder parity is checked for all 16 languages. Japanese uses the English Alibaba Cloud logo, `ja` PDF metadata, `ja-JP` cover dates and `、` list separators. |
| `tokens.ts` | The PDF's colours; `tokens.test.ts` fails if they drift from `src/styles/tokens.css`. |

## Checks

- `npm test`: model, SVG structure (every card, badge, frame and edge, plus a snapshot in `__snapshots__`; refresh with `UPDATE_SNAPSHOTS=1`), typesetting, fonts, file names, token drift, and `scripts/export/pdf.test.ts`, which generates PDFs in Node and reads them back with pdf.js (pages, text, link annotations, vector diagram, speed).
- `npm run export:samples`: English, Korean, Chinese, Japanese and a product-need sample, checked and rendered to PNG in `screenshots/export/samples/`, plus the 25-plus-card speed run.
- `node --import ./scripts/alias.mjs --test --test-concurrency=1 scripts/export/pdf.test.ts scripts/export/authored-pdf.test.ts scripts/export/workflow-pdf.test.ts`: PDF regression tests, including four languages × both audiences, mixed-language workflow reports, legacy-price exclusion and page-boundary checks. Run from `apps/web`.
- `node --import ./scripts/alias.mjs scripts/export/make-pdfs.ts --only draft-ja --out ../../output/pdf`: generate and render just the Japanese verification sample. Its title/customer explicitly label it as a sample; its architecture and English source quotations come from the existing `residency` recording, with a synthetic Japanese draft. It is not a recorded Japanese model response.
- `node scripts/export/e2e-browser.mjs`, `e2e-perf.mjs`, `e2e-header.mjs`: the real app in headless Chrome against your own Vite port (see the script headers). `e2e-browser.mjs` runs a replay, so it downloads the basic version.
- `node --import ./scripts/alias.mjs scripts/export/e2e-overlay.mjs [url]`: the overlay with `/api/health` and `/api/proposal` stubbed in the page; screenshots in `screenshots/export/overlay/` (in progress, failed, quota, slow, unavailable; light and dark; 1440x900 and 1040x800; en and ko) and behaviour checks (modal and inert, Escape does not stop, Stop downloads nothing, a finished draft downloads twice in a row, replay disables AI drafting).
- Draft fixtures: `scripts/export/drafts/*.json` (en, ko, zh, ja and one long). The existing drafts were drafted by Qwen from recorded sessions and edited by hand; `japanese-ja.json` is a synthetic export regression fixture. `npm run export:samples` renders each sample with and without one; `checks.ts` checks the section order, every need, quote and reason, no text past the margins or into the footer, no orphaned sub-heading, and no hidden word.

## Known limits

- The catalog is English only, so product purposes and notes stay English in Korean, Chinese and Japanese proposals (the words around them are translated).
- A character no Noto slice covers (an emoji) is replaced by `?`; an arrow by `->`.
- JP 5.3.1 has 124 CSS slices. The web build emits 246 JP WOFF files totaling 7,219,928 bytes (largest: 63,048 bytes), plus lazy loader chunks; none loads until a proposal needs it. A nine-page `draft-ja` sample embeds 45 font streams totaling 78,802 compressed bytes (103,098 uncompressed). `report.fontBytes` measures fetched WOFF bytes, not embedded font bytes.
- This is the requested horizontal kinsoku subset, not all of JLReq: no vertical writing, ruby layout, hanging punctuation, punctuation compression or paired ellipsis/dash handling. A protected group wider than its entire line is kept intact and may overflow; real PDF margin checks still apply. Explicit hard line breaks are preserved. Diagram card-title wrapping is owned by the shared core/workflow layout modules, not `typeset.ts`.
