# Spectrum V2 Phase 05 - Visual consistency pass

Status: **complete for review**. Frontend-only presentation work. No provider contract, route, workflow, or mock behavior changed except where a layout bug required it.

## What was out of system

The Phase 04 screenshots are the "before" evidence. The audit found three kinds of drift:

1. **Bypassed primitives.** Reconciliation, the unsupported-interface fallback, and app settings used one-off classes instead of the shared panel, field-row, action-bar, and page-header primitives. That produced inconsistent padding, heading sizes, input widths, and action alignment.
2. **Root token gaps.** Several spacing tokens were undefined, control heights were 38 px in one layer and 30-34 px in another, and the finance navigation strip overflowed its container with a visible scrollbar artifact.
3. **Chart ambiguity.** The dashboard dot chart had no stated per-dot unit, squeezed its axis labels, and showed currency on every column value, which crowded the matrix at narrow widths.

## Changes

### Shared primitives

`src/components/ui/Layout.tsx` + `src/spectrum/layout.css`

- `PageHeader`, `ContentPanel`, `SectionHeader`, `FieldRow`, `ActionBar`, `RecordList`, and `RecordRow` are the single layout vocabulary.
- Contract encoded in CSS: panel padding `16-24px`, field spacing `12-16px`, section spacing `24-32px`, desktop controls `36-40px`, mobile targets `>=44px`, radii `4/6/8`.
- Only `v2.css` tokens are used, so legacy pages that share the tokens stay visually equivalent without a rewrite.
- `RecordRow` no longer nests row-action buttons inside the selectable button. Actions render as siblings in the grid; mobile grid columns collapse to one.

### Reconciliation

`src/specialized/pages/ReconciliationWorkspacePage.tsx`, `src/finance/finance.css`

- Rebuilt on the shared primitives: page header, statement-line panel, match panel, financial summary, and confirmed state.
- Fixed: heading hierarchy, input widths, record composition, action alignment, summary alignment, repeated warning copy, and the finance nav scrollbar artifact.
- Preserved smoke contract exactly: `INV-2026-084`, `Record mock match`, first exact `Confirm`, then `Confirmed`.

### Settings

`src/settings/SettingsCenterPage.tsx`, `src/index.css`

- App-specific configuration uses a single-column `settings-layout--single` instead of reserving an empty category rail.
- Removed the clipped 184 px column that cut off section content and the footer.

### Dashboard chart

`src/components/charts/SpectrumDotMatrixChart.tsx`, `src/pages/dashboard-v2.css`

- Fixed per-dot unit derived from a 1/2/5 x 10^n "nice" unit, disclosed in the caption: `Each dot = PKR 20,000`.
- 14 rows for the current data, keeping the matrix between 10 and 20 rows; empty rows remain visible as scale.
- Three axis ticks (`PKR 280K`, `PKR 140K`, `PKR 0`) and exact values under each column (`160K` ... `265K`).
- Currency moved off each column value into the axis/caption, which fixed label overflow at 390 px. Exact `PKR` values remain in the tooltip and accessible summary.
- Focusable tooltip; `role="img"` summary lists every exact value, the scale maximum, and the unit.

### Global root fixes

`src/index.css`

- Filled undefined spacing tokens and normalized control radii/heights.
- Mobile controls inside the V2 shell and reconciliation are `44px`.
- Scoped empty states so legacy screens do not inherit finance empty-state styling.

## Before / after evidence

`npm run capture:phase-05` writes `screenshots/spectrum-v2-phase-05/`:

| Before (Phase 04) | After (Phase 05) | What to compare |
| --- | --- | --- |
| `before/1440x900-dashboard.png` | `after/1440x900-dashboard.png` | Dot matrix scale, unit disclosure, label crowding |
| `before/1440x900-reconciliation.png` | `after/1440x900-reconciliation.png` | Panel padding, heading order, input widths, action row |
| `before/768x1024-reconciliation.png` | `after/768x1024-reconciliation.png` | Tablet reflow, touch targets |
| `before/390x844-mobile-dashboard.png` | `after/390x844-mobile-dashboard.png` | Chart fit, no horizontal scroll |
| - | `after/390x844-mobile-reconciliation.png` | Mobile reconciliation controls at 44 px |
| - | `after/1440x900-reconciliation-confirmed.png` | Confirmed composition and summary |
| - | `after/1440x900-field-service-list.png` | New metadata model inside the same primitives |
| - | `after/1440x900-field-service-form.png` | Form field spacing and relational fields |
| - | `after/1440x900-dispatch-board-unsupported.png` | Unsupported metadata fallback |
| - | `after/1440x900-settings-field-service.png` | App settings single column |
| - | `after/1440x900-dynamic-sidebar.png` | Metadata menus in navigation |
| - | `after/1024x768-reconciliation.png` | Intermediate breakpoint |

`metrics.json` records, per page: horizontal overflow, clipped elements, panel padding, control heights, heading/action alignment, chart rows/columns/ticks/caption/tooltip, and label overflow.

Last capture: **17 screenshots, 0 issues**. Every page reported `horizontalOverflow=0` and no clipped elements.

## Alignment audit results

| Check | Result |
| --- | --- |
| Panel padding 16-24 px | Pass on captured panels |
| Desktop controls 36-44 px | Pass |
| Mobile targets >=44 px | Pass (shell + reconciliation at 390 px and 768 px) |
| Header text and page actions aligned | Pass |
| No horizontal overflow | Pass at 390/768/1024/1440 |
| No content touching panel borders | Pass (no clipped elements after scoping the table scroll region) |
| Numerics/currency | Tabular numerals, `Intl` en-PK formatting |
| Status meaning | Badge tone plus text, never color alone |

Legacy screens that still use equivalent token values were documented rather than rewritten: the tokens were fixed at the root, so their spacing and radii move with the system. Only screens with an actual bypass (reconciliation, unsupported fallback, app settings) were rebuilt on primitives.

## Remaining limitations

- No human visual sign-off. Verification is Chromium screenshots plus DOM measurement. Subjective hierarchy and brand judgment still need a reviewer.
- The dot matrix rounds to the nearest whole dot per column; the caption and tooltip disclose that exact values can differ by up to half a unit.
- Legacy specialized workspaces (POS, barcode, documents, discuss, planning, import/export, previews, customization, workstation) share the corrected root tokens but were not individually recomposed. They are visually equivalent, not redesigned.
- The app-settings page shows the shared concept preview; it is not a backend configuration surface.
- Capture is Chromium-only. Firefox and WebKit rendering were not pixel-checked.
