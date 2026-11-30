# Frontend Audit — Phase 11

Scope: the frontend-only QuanLinx Web Client at baseline commit `a702366` (Phase 10). Four read-only reviews covered (1) runtime correctness and state/provider consistency, (2) security and data handling, (3) accessibility and semantic structure, and (4) bundle composition and performance. No Critical finding was found. Every High finding was fixed before this release candidate; Medium findings were fixed where the change stayed small, otherwise documented in `docs/known-limitations.md`.

Severity means: **Critical** = release blocking data loss or exposure; **High** = incorrect behavior reachable in a normal demo workflow; **Medium** = degraded accessibility, safety or maintainability with a workaround; **Low** = polish or future-proofing.

## Findings and resolution

| ID | Severity | Finding | Resolution |
| --- | --- | --- | --- |
| F-01 | High | A stored session was restored without re-checking user status or company membership, so a deactivated or unauthorized user kept a usable session. | `createMockProvider()` now validates `expiresAt`, user status and `companyIds` on restore and clears an invalid stored session. Regression test added. |
| F-02 | High | Company switching updated `WorkspaceProvider` state but left the mock session on the old company; reload returned to the previous company and stale queries survived. | Added `SessionProvider.setActiveCompany`, called from `setCompanyId`, with `queryClient.invalidateQueries()`. Regression test added. |
| F-03 | High | `DataExportWorkspacePage` and `DocumentPreviewWorkspacePage` imported `mockEngineProvider` directly, bypassing the shared `EngineProvider` and its typed context. | Both pages now use `useEngineProvider()`. |
| F-04 | High | Export used the legacy `res.company` / `providers.models` list while the engine exposes `res.partner`; the model selector and field list could disagree. | Export now lists models and fields through the engine provider using `item.id`. |
| F-05 | High | CSV export wrote raw display strings; a value beginning with `=`, `+`, `-`, `@` or whitespace could execute in a spreadsheet. | `toCsv` uses the shared `sanitizeCsvCell`; engine and specialized CSV paths use one serializer. Regression test added. |
| F-06 | Medium | Resting shadows on cards and controls conflicted with the Spectrum "no ornamental shadow" rule. | Removed resting shadows; elevation is reserved for overlays. |
| F-07 | Medium | Muted text and several semantic badge inks fell below the AA contrast target on warm surfaces. | Darkened `--color-muted` to `#6C6B64` and added darker `*--ink` accent tokens used by badge text. |
| F-08 | Medium | Focus was a low-contrast box-shadow only; keyboard focus could be missed. | Visible 2 px `outline` with 2 px offset on all focusable controls, including portaled content. |
| F-09 | Medium | Font stacks named `Inter` / `Space Grotesk` but the project ships variable fonts, so the loaded face was not reliably used. | Declared `Inter Variable` and `Space Grotesk Variable` first in the shared tokens and CSS families. |
| F-10 | Medium | Checkbox and Toggle derived input IDs from labels, so repeated labels produced duplicate DOM IDs. | Both primitives use React `useId()` plus the label. |
| F-11 | Medium | `readRecent` in relation widgets read storage without guarding malformed or unavailable data. | Added a guarded read with a safe empty fallback. |
| F-12 | Medium | `Intl.NumberFormat` / `Intl.DateTimeFormat` instances were rebuilt on every cell render in large tables. | Cached formatters by locale/precision/timezone. |
| F-13 | Low | No skip link; the shell had no single main landmark target. | Added a visible-on-focus skip link and `main#main-content`. |
| F-14 | Low | The responsive smoke test could pass when optional views never rendered, and it ignored page/console/HTTP errors. | Hardened with explicit waits, business-content assertions, error listeners and `try/finally`. |
| F-15 | Low | Repeated adaptive mutations caused false-negative responsive failures while the page was still loading. | Smoke scripts wait for `main` to be visible before assertions. |

## Blocked by design, not by this release

- The 500 kB uncompressed main-chunk advisory remains; `react-dom-client.production.js` alone contributes ~645 kB rendered. Raising the Vite warning threshold was rejected.
- Initial JS near 150 kB gzip would require removing or rewriting core React, Router, Query and Zod dependencies, which is out of scope.
- Firefox and WebKit are unavailable in this environment; Chromium emulation covers the responsive matrix, but native Safari/device rendering is not verified.
- Screenshots were generated and checked programmatically; no visual inspection was available.

## Verification

- `npm run typecheck` — passed.
- `npm test -- --run` — 42 files / 190 tests passed (187 Phase 01–10 tests preserved, 3 new regressions).
- `npm run build` — passed; unchanged Vite warnings only.
- `npm run smoke:responsive` — 9 viewports × 7 checks passed with no page, console or HTTP errors.
- `npm run smoke:workflows` — 12/12 workflows A–L passed with business-outcome assertions.
