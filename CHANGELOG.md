# Changelog

## 0.5.3 – 2026-12-14

- ART Šablony button now uses the real colored seven-circle ART Seed of Life geometry and ART 300/700 palette from the user-provided 2026-12-10 vector source and color manual.
- Replaced custom settings drawing with a classic eight-tooth, stroke-only outline gear using currentColor.
- Added reusable compact vector source assets, preserved accessible button labels and light/dark theme behavior.
- Added browser test of colors, circle count, gear shape/fill, accessibility and toolbar rendering.
- No changes to exported DOCX/PDF content, templates or Native Messaging.


## 0.5.2 – 2026-12-14

- Redesigned ART Šablony → Náhled a kontrola as a compact, separate preview mode.
- Removed the 420px internal scrollable iframes and the extra long PDF-page gallery.
- Side-by-side scaled source excerpt and actual PDFKit page; show one real page at a time with previous/next controls.
- Hide the large template gallery and settings during preview; return to settings from an explicit Back button.
- No nested scrollbars; responsive narrow-screen switcher between source and PDF.
- Preserved word/table/media preflight and original WordCraft/PdfCraft export.
- Added real-Chrome viewport regression at desktop and smaller heights, plus screenshot documentation.


## 0.5.1 – 2026-12-14

- Restored the standalone gear button next to ART Šablony in the ChatGPT response toolbar.
- ART Šablony opens a full visual gallery; the gear opens settings with the same previews in a horizontal strip.
- Added 11 distinctive CSS-based A4 document miniature previews representing contracts, reports, analytics, presentations and all seven ART apps.
- Accessible template card selection, category filters, selected-card highlighting, automatic horizontal scroll and synchronized template/color settings.
- Added screenshots and gallery regression tests; all preview artwork is local and uses no stock images.
- Clarified that representative preview colors are illustrative, not an approved Seeds of Life corporate identity palette.
- Preserved previous quick WordCraft/PdfCraft export and native preview functionality.


## 0.5.0 - 2026-12-14

- Renamed the combined export button to ART Šablony; it now opens the professional template panel.
- Real PDFKit page-preview thumbnails and page-count/text-recall QA (macOS).
- Local export history, file fingerprints, document version comparison, explicit iCloud Drive destination.
- Optional text redaction (contacts, IBAN, accounts), self-contained ZIP archive with CSV/media and per-file SHA-256.
- Source table of contents and reference appendix; eleven ART/report templates with editable accent.
- User-supplied conversations.json import for locally archived chat history; preserves user/final-assistant text only.
- Browser PDF rendering restricted by content-security policy; extended OOXML/native validation.
- Node tests, Python native service tests, Chrome regression and actual WordCraft/PDFKit checks.


## 0.4.0 – 2026-12-14 (ART Craft Export preview)

- Added ART Craft Export advanced settings panel and side-by-side local content/print preview.
- Shared document snapshot for DOCX and PDF plus native single-click dual-format export.
- Structured document model with headings, tables, links, images and preflight checks.
- Contract, analysis, report and presentation print templates with adaptive A4 landscape for wide tables.
- Optional ZIP archive containing locally captured HTML and a JSON manifest with SHA-256 text fingerprint.
- Scoped export options: final answer, selected loaded assistant replies or all loaded assistant replies.
- Persistent non-sensitive preferences via extension storage; original quick buttons remain available.
- Added security boundaries, visual warnings, and regression fixtures; no remote conversion service.


## 0.3.10 - 2026-12-14

- Preserve generated images and SVG diagrams wrapped in clickable links in DOCX, including figure captions and nested inline wrappers.
- Emit real OOXML hyperlink relationships and keep visible link labels unmodified; accept only http(s) and mailto targets.
- Correct OOXML child ordering for paragraph styles, run formatting and table properties, improving rendering consistency in Microsoft Word, WordCraft and macOS Quick Look.
- Use cross-application Arial for DOCX body and headings (matching the PDF fallback on macOS) and explicitly left-align descriptive table cells while keeping numeric cells right-aligned.
- Add real-browser end-to-end regressions for a short answer and a multi-page A4 Czech contract-style report: DOCX ZIP/XML, 160 mm tables, images, hyperlinks and actual PDF pagination.
- Add a PDFKit page renderer for manual visual inspection of every PDF page.

## 0.3.9 - 2026-12-14

- Fix WordCraft missing-font dialog: generated DOCX uses Inter, the editor's built-in fallback, instead of hard-coding Aptos.
- Set OOXML Czech language (cs-CZ) for body text, headings and individual runs; add settings.xml language hint.
- Exclude interim status/progress/commentary fragments: export only the last final assistant message, grouping related final fragments by stable message ID.
- Prefer the final answer heading for a professional document filename rather than the often informal user prompt.
- Keep A4 table layout, embedded charts/images and native WordCraft/PdfCraft handoff unchanged.


## 0.3.8 - 2026-12-14

- A4 portrait contract-style reports with 25 mm horizontal margins, 10.5 pt typography, consistent heading hierarchy and numbered pages.
- DOCX table widths normalized to exactly 160 mm/9072 twips; proportional columns, fixed grid, repeatable header rows, shaded alternate rows, numeric alignment and narrow-cell image scaling.
- PDF print layout forces every table inside the A4 printable area, wraps long text and uses compact typography for wider tables.
- Preserve Czech nonbreaking spaces and fix one-letter prepositions, dates, currency and common units.
- Add an eight-column, multi-page regression fixture with long Czech contract text, merged cells and an SVG chart.
- Prevent PDF overflow and overlapping graphics by removing web-only fixed widths and heights before pagination; handle wrapped text inside merged cells.
- Retain the full-answer and embedded-media fixes from v0.3.7.


## 0.3.7 - 2026-12-14

- Capture all assistant message fragments within the same response, fixing truncated exports that contained only a status/progress line.
- Preserve raster images, SVG charts/diagrams and Canvas drawings as embedded OOXML media inside actual DOCX documents.
- Inline computed typography and layout styling and embedded images into print HTML for PDF export.
- Explicitly warn if a visual asset cannot be captured rather than silently dropping it.
- Fix unhandled asynchronous export errors and include JavaScript syntax validation in CI.
- Update Firefox/Chromium/Safari script copies and allow richer native PDF payloads (up to 64 MiB).
- Add a browser regression fixture exercising multiple text fragments, table, image, SVG and Canvas.


## 0.3.6 - 2026-10-15

- Fixed duplicate PdfCraft application instances on macOS.
- The native bridge no longer launches the PdfCraft executable with `--new-window` for every export.
- PdfCraft is now opened through macOS LaunchServices using bundle identifier `ai.storyteller.pdfcraft`, which reuses the existing running application instance.
- Repeated PDF exports open additional documents in the same PdfCraft application instead of creating extra Dock icons/processes.
- Verified locally: process count remained 1 after two consecutive opens.

## 0.3.5 - 2026-10-15

- Fixed missing Craft buttons after the contextual-placement change.
- The previous logic selected the first `.turn-action-controls` in a complete turn, which is often the **user-message toolbar** and is normally hidden at opacity 0.
- Toolbar discovery now walks outward from the assistant message and selects the nearest response action row owned by that assistant response.
- Misplaced controls in the user toolbar are removed and recreated in the assistant toolbar.
- Intermediate Work/agent progress surfaces remain excluded.

## 0.3.4 - 2026-10-15

- Craft export controls are now rendered **only inside ChatGPT's real response action toolbar** (`.turn-action-controls`).
- Intermediate Work/agent status cards, progress updates, tool-state blocks, and other non-final surfaces no longer receive WordCraft/PdfCraft buttons.
- Any misplaced controls left by older versions are automatically removed during rescans.
- Removed the old fallback that placed export buttons directly below arbitrary assistant content.
- Chromium and Firefox builds rebuilt with the stricter placement rule.

## 0.3.3 - 2026-10-14

- Added automatic reinjection into already-open ChatGPT tabs after extension reload/start.
- Added `scripting` permission so the background process can refresh the content script without requiring a hard page reload.
- Added a shared active-instance marker so older content-script instances immediately become inert after reinjection.
- Stale instances now disconnect their MutationObserver and stop handling pointer, click, keyboard and hover events.
- Invalidated extension contexts are retired quietly instead of producing repeated console warnings or triggering PDF fallback.
- This addresses the recurring `Extension context invalidated` condition caused by reloading/updating an unpacked extension while ChatGPT tabs remain open.

## 0.3.2 - 2026-10-14

- Added self-healing content-script reinjection support from the extension background process.
- Added guarded cleanup for stale Craft UI when a new content-script instance is injected.

## 0.3.1 - 2026-10-14

- Removed the final `insertAdjacentElement` code path that could still trigger `HierarchyRequestError`.
- Toolbar placement now uses guarded `parent.insertBefore(...)` logic only.
- Corrupted/stale Craft toolbar nesting is discarded and recreated instead of re-parented through an unsafe DOM relationship.
- Native bridge calls now detect an invalidated extension context and fail cleanly instead of throwing uncaught runtime errors.
- Rebuilt Chromium and Firefox development packages.

## 0.2.9 - 2026-10-14

- Fixed `HierarchyRequestError` caused by the Adobe-action detector accidentally matching the Craft PdfCraft button itself.
- Adobe detection now explicitly prefers `.acrobat-chatgpt-response-convert-btn` and excludes elements inside `.craft-export-actions`.
- Added ancestor/descendant guards before toolbar re-parenting so the extension can never insert a parent into its own descendant tree.
- Rebuilt both Chromium and Firefox development packages.

## 0.2.8 - 2026-10-14

- Fixed Firefox async response handling for Native Messaging.
- Firefox now returns a Promise from `runtime.onMessage`, matching Firefox WebExtension semantics.
- Chrome keeps its callback + `return true` path unchanged.
- Rebuilt the Firefox development package with the current WordCraft/PdfCraft native bridge integration.

## 0.2.7 - 2026-10-14

Current working macOS integration release.

- WordCraft DOCX export now opens the generated document through the WordCraft bundle identifier.
- WordCraft is explicitly activated after the document is opened so the exported file is visible immediately.
- Native bridge fallback behavior remains available when direct desktop integration cannot be used.
- Chromium and Firefox builds remain supported from the same WebExtension source.

## 0.2.6 - 2026-10-14

- Fixed DOCX payload decoding in the macOS Native Messaging bridge.
- Verified native WordCraft handoff with a real generated DOCX.
- Added local DOCX persistence before desktop-app opening.

## 0.2.5 - 2026-10-14

- Added direct DOCX opening in WordCraft through the local Native Messaging bridge.
- Added browser-download fallback when WordCraft integration is unavailable.
- Updated WordCraft hover text for direct desktop opening.

## 0.2.4 - 2026-10-14

- Refined hover lifecycle.
- Tooltip text wraps to the corresponding button width.
- Added one Adobe-style separator per Craft action.
- Normalized compact toolbar styling.

## 0.2.3 - 2026-10-14

- Added reliable body-level tooltip rendering.
- Added guaranteed hover highlighting.
- Added Adobe-style vertical separator.
- Kept WordCraft direct DOCX export and PdfCraft direct-open workflow.

## 0.2.2 - 2026-10-14

- Isolated tooltip rendering from ChatGPT toolbar layout.
- Prevented tooltips from expanding or breaking the action row.
- Preserved direct PdfCraft opening without automatic print dialog.

## 0.2.1 - 2026-10-14

- Added Adobe-style hover highlighting.
- Added explanatory WordCraft/PdfCraft tooltips.
- PdfCraft now opens the generated PDF directly in PdfCraft without opening its Print dialog.
- WordCraft remained download-based at this stage.

## 0.2.0 - 2026-10-14

- Reworked interaction handling around ChatGPT's React toolbar.
- Craft actions now run on capture-phase `pointerdown` with click/keyboard fallback.
- Added duplicate-action protection and pressed-state feedback.

## 0.1.9 - 2026-10-14

- Hardened click hit targets.
- Added capture-phase click interception.
- Kept native PdfCraft bridge integration.

## 0.1.8 - 2026-10-14

- Added optional macOS Native Messaging bridge.
- Added background extension process for native messaging.
- Added local PDF generation and direct PdfCraft opening.
- Added Chrome/Firefox native-host installer.
- Added browser print fallback when native PdfCraft bridge is unavailable.

## 0.1.7 - 2026-10-14

- Fixed toolbar overlap.
- Prevented ChatGPT CSS from collapsing labeled Craft buttons.
- Positioned Craft controls after the complete Adobe action group.

## 0.1.6 - 2026-10-14

- Added visible Czech/English labels.
- Added prompt-derived filenames.
- Improved local PDF export flow.

## 0.1.5 - 2026-10-14

- Added official WordCraft and PdfCraft application icons from the upstream public repositories.
- Added attribution documentation.
- Matched Adobe icon sizing in the toolbar.

## 0.1.4 - 2026-10-14

- Updated ChatGPT DOM targeting for the current assistant-message markup.
- Anchored Craft actions beside the Adobe PDF control.

## 0.1.3 - 2026-10-14

- Improved ChatGPT toolbar placement.
- Added direct Adobe-action anchoring with fallback discovery.

## 0.1.2 - 2026-10-14

- Fixed visibility on the current ChatGPT UI.
- Moved injection away from brittle toolbar internals.

## 0.1.1 - 2026-10-14

- Added original extension icons in all required sizes.
- Added a generated Safari Web Extension Xcode wrapper for macOS/iOS.
- Validated the macOS Safari wrapper with an unsigned Xcode Debug build.
- Updated browser packages to include icons.

## 0.1.0 - 2026-10-14

Initial public release.

- Native-style actions below ChatGPT assistant responses.
- Real local OOXML DOCX generation for WordCraft.
- Clean browser print workflow for PdfCraft/PDF.
- Chrome/Chromium and Firefox manifests.
- Safari conversion instructions.
- Czech and English localization.
- Privacy-first runtime.

---

Project created and maintained by **[robertdominik618](https://github.com/robertdominik618)**.
