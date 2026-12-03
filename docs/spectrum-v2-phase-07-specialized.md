# Spectrum V2 Phase 07 — Specialized Interfaces

Phase 07 rebuilds the specialized business interfaces on the Spectrum V2 foundation. It keeps the
metadata-driven renderer registry, the mock providers and every Phase 01–06 checkpoint intact. It adds no
backend, database, live Odoo integration or business engine.

- Baseline: `68ab1b2` / `spectrum-v2-phase-06-local`
- Work branch: `feature/spectrum-v2`
- Scope: frontend only, browser-local demonstration providers

## Interface inventory

All defined interfaces are registered from metadata in `src/specialized/metadata.ts`. Renderers are resolved
from the definition's `layoutType`, never from the application name.

| Interface | Layout type | Renderer | State |
| --- | --- | --- | --- |
| Point of Sale | `pos-workspace` | `PosWorkspacePage` | Recomposed |
| Barcode operations | `scan-workspace` | `BarcodeWorkspacePage` | Recomposed |
| Manufacturing workstation | `workstation` | `ManufacturingWorkspacePage` | Recomposed |
| Bank reconciliation | `reconciliation` | `ReconciliationWorkspacePage` | Preserved from Phase 05 |
| Documents | `document-library` | `DocumentsWorkspacePage` | Recomposed |
| Discuss | `communication` | `DiscussWorkspacePage` | Recomposed |
| Planning | `timeline` | `PlanningWorkspacePage` | Recomposed |
| Data import | `wizard` | `DataImportWorkspacePage` (exact loader) | Recomposed |
| Data export | `wizard` | `DataExportWorkspacePage` (exact loader) | Recomposed |
| Document previews | `document-preview` | `DocumentPreviewWorkspacePage` | Recomposed |
| Customization | `configuration` | `CustomizationWorkspacePage` | Recomposed |
| Dispatch board | `dispatch-board` | none | Metadata preserved, unsupported |

Registered layout renderers: `communication`, `configuration`, `document-library`, `document-preview`,
`pos-workspace`, `reconciliation`, `scan-workspace`, `timeline`, `workstation`. The two wizards also declare the
`wizard` layout, but each has its own exact renderer because they are not interchangeable.

## Renderer contract

`src/specialized/registry.ts` owns resolution:

1. an exact interface loader registered with `registerLoader(interfaceId, loader)` wins;
2. otherwise the loader registered for the definition's `layoutType` with `registerLayout(layoutType, loader)` is used;
3. otherwise the definition has no renderer and `UnsupportedInterfacePage` is shown.

`SpecializedRoute` only lazy-loads a renderer after availability checks pass. Load errors fall back to the shared
`Gate` with a visible reason. The fallback page keeps every declared action, data requirement and device layout, and
lists the renderers registered in the build. A new interface can therefore reuse a page by declaring an existing
layout type, and a new layout renderer can be added without editing metadata or routing.

Limitations of the contract:

- a layout renderer receives the whole definition and is responsible for reading its own data requirements;
- an unknown layout type is preserved but cannot render until a renderer is registered;
- the two `wizard` interfaces need explicit loaders because their content is not generic;
- the registry does not validate that a renderer actually honours every declared action. That remains a renderer
  implementation concern and is kept visible on the fallback page.

## Shared presentation

Specialized pages now compose the shared Spectrum primitives in `src/components/ui/Layout.tsx`:
`PageHeader`, `ContentPanel`, `SplitPane`, `RecordList`/`RecordRow`, `ActionBar`, `FormGroup`, `FieldRow`,
`TabNav` and `SectionHeader`. `src/spectrum/layout.css` owns spacing, panels and responsive rules.

New specialized-only helpers:

- `src/specialized/components/Workspace.tsx`: `SpecializedWorkspace`, `CatalogGrid`, `Metric`, `ProgressTrack`.
- `src/specialized/components/ReportView.tsx`: `ReportView`, `ReportTable` for supplied report metadata and values.

`SpecializedPageFrame`, the legacy `SpecializedBanner` and `specialized-grid` were removed. The simulation
boundary is a single compact note under the page header instead of a page-wide warning banner. CSS in
`src/specialized/specialized.css` now only covers catalog buttons, cart tables, timelines, conversations, wizards
and the print preview, using V2 tokens. The POS split is 65/35 at desktop and collapses below 1080px.

During the shared-component pass, `RecordRow` subtitles and metadata now truncate with ellipsis so long document
names or tags cannot widen a list, and `SplitPane` accepts a class name for the POS ratio without duplicating the
component.

## Interface changes

- **POS** — retail workstation with catalog/cart split, search, customer, quantities, discount, tax, cash/card
  simulation, hold/resume, checkout and returns. Mock session cash and orders remain company-isolated.
- **Barcode** — keyboard-wedge capture on Enter, manual entry, location/batch/serial fields, duplicate rejection,
  undo and operation completion. No camera or scanner hardware is claimed.
- **Manufacturing** — work operation selection, stage badges, progress, quantity recording, start/pause/resume/done
  transitions and maintenance requests. Materials and BOM explicitly show no supplied lines rather than inventing
  quantities.
- **Reconciliation** — the Phase 05 presentation and workflow are unchanged: statement selection, suggestions,
  partial matches, difference validation and confirmation. No accounting entry is posted.
- **Documents** — folder filtering, search, rename, move, archive/restore and metadata-only uploads. File bytes never
  leave the browser; unsafe kinds are recorded as metadata.
- **Discuss** — channel selection, message list, mock message creation and read state.
- **Planning** — day/week timeline, event creation/editing and overlap rejection on one resource.
- **Data import** — CSV parsing in-browser, field mapping, validation preview and simulated import history. Cell
  values pass through the existing formula neutralization before display.
- **Data export** — field selection, preview and formula-safe CSV download; no data leaves the browser.
- **Document previews** — reusable sales/purchase/receipt/report print layouts with a mock copy download and print
  styles.
- **Customization** — metadata-only field/menu/view preview with save, discard and restore defaults, still inside
  the Settings/Studio boundary.

## Specialized reports

`FinanceReportsPage` keeps its Phase 04 chart, filters and controls. Its detail table now consumes the shared
`ReportTable`. `ReportView`/`ReportTable` only render caller-supplied columns, rows, footers and notes; they do no
aggregation, formatting rules or posting. A future report supplies its own metadata and final values.

## Universal-view migration audit

The universal engine views were inspected for true Spectrum V2 inheritance:

| Screen | Current inheritance | Result |
| --- | --- | --- |
| List | Engine table, toolbar and filter builder; V2 shell, tokens and responsive rules | Retained engine markup |
| Form | Engine form sections, tabs and registered `FieldControl` widgets | Retained engine markup |
| Kanban | Engine board and workflow stage controls | Retained engine markup |
| Calendar | Engine month/agenda views and dialog | Retained engine markup |
| Graph | Engine toolbar plus `SpectrumDotMatrixChart` | Already uses the shared chart |
| Pivot | Engine pivot table, filters and safe CSV export | Retained engine markup |
| Activity | Engine activity list, reminders and reschedule controls | Retained engine markup |
| Record detail/dialog | Engine preview dialog and shared shell | Retained engine markup |

These views intentionally remain on their engine-owned markup and CSS. They inherit the V2 shell and tokens and
pass the responsive smoke at every viewport, but they do not compose `Layout.tsx` primitives. Rewriting them would
be a view-engine rebuild, which Phase 07 excludes. They are recorded here as exceptions, not as completed
migrations. The shared component fixes made in this phase (record-row truncation, split class) do not change
engine behavior.

## Synthetic compatibility

- `registry.test.ts` proves layout reuse for an unknown application, exact-renderer precedence, unknown-layout
  preservation and discoverability of registered layouts.
- `Schema`/provider tests continue to accept metadata-defined views, widgets and application records.
- `SettingsCenterPage.test.tsx` proves a second synthetic application (`equipment-rental`) appears in the dynamic
  application configuration folder and an unknown application stays discoverable with an explicit state.
- `UniversalFormView.test.tsx` proves registered widgets render and an unregistered widget is reported rather than
  silently dropped.
- Navigation and availability remain permission- and application-aware through the existing provider tests.

## Capability matrix

| Area | Supported (simulated) | Partial / not simulated |
| --- | --- | --- |
| POS | Session, cart, totals, payment capture, hold/resume, checkout, return | Real payment, stock move, receipt printer |
| Barcode | Enter/manual capture, duplicate check, undo, completion | Scanner/camera hardware, batch/serial validation |
| Manufacturing | Work operation stages, progress, quantities, maintenance note | Manufacturing orders, materials, BOM, consumption |
| Reconciliation | Match, partial match, difference check, confirm/undo | Journal posting, bank feed |
| Reports | Supplied report values and reusable table | Accounting calculations, live report engine |
| Documents | Folders, tags, preview, rename/move/archive metadata | File storage, external sharing |
| Discuss | Channels, messages, read state | Real messaging, notifications |
| Planning | Day/week timeline, create/edit, overlap rejection | Calendar sync, conflict resolution workflow |
| Import/export | CSV parse, mapping, validation, safe download/history | Live records, server upload |
| Previews | Print-friendly layouts and mock download | Real document generation |
| Customization | Metadata preview, save/discard/restore | Engine metadata mutation |
| Dispatch board | Metadata, actions and data requirements preserved | Renderer not shipped |

## Responsive and evidence

Captured into `screenshots/spectrum-v2-phase-07-specialized/`:

Static pages (`node scripts/spectrum-v2-phase-07-capture.mjs`):

- 13 desktop screens at 1440×900 (12 specialized/report screens plus the unsupported fallback);
- POS and barcode at 1920×1080, 1280×800, 1024×768, 768×1024 (tablet POS), 390×844 and 320×640 (mobile barcode);
- DOM measurements in `measurements.json`: 25 screens, 305 navigation links, 0 measured overflow/clipping/control
  issues;
- POS desktop split measured at 0.649 (catalog share), inside the 60–65% target.

Interaction states (`node scripts/spectrum-v2-phase-07-states.mjs`):

- POS: open register session, populated cart, held order, completed checkout and the returns panel
  (`1440x900-pos-session-open|cart|held|checkout-complete|returns.png`);
- Barcode: workspace with a captured scan (`1440x900-barcode-scanned.png`);
- Manufacturing: started operation with recorded quantities and progress (`1440x900-manufacturing-progress.png`);
- Import wizard: mapping and validation steps (`1440x900-import-mapping.png`, `1440x900-import-validation.png`);
- Export wizard: generated preview (`1440x900-export-preview.png`);
- Universal views: desktop and mobile sale-order lists (`1440x900-universal-list.png`,
  `390x844-universal-list.png`);
- DOM measurements in `measurements-states.json`: 12 state screens, 0 measured issues.

There is no modal POS checkout dialog: the focused checkout experience is the Current-order panel with the
persistent financial summary and one prominent Checkout action. That is the captured state.

Before/after images were not captured because the rewritten pages no longer share a stable selector contract with
the Phase 06 build; the earlier Phase 12 review images are retained as historical reference. Screenshots and DOM
measurements are evidence only. Human visual inspection was not available in this session (the reviewing agent
cannot render images), so this document does not claim human visual approval.

## Validation

- `npm run typecheck` — passed.
- `npm test -- --run` — 221 tests across 46 files passed (214 baseline + 7 new).
- `npm run build` — passed; existing >500 kB chunk advisory remains.
- `npm run smoke:responsive` — 9 viewports × 20 checks passed, no page/console/HTTP errors.
- `npm run smoke:workflows` — 12/12 workflows A–L passed.
- Phase 07 capture — 25 static screens + 12 interaction states, 0 measured issues.

## Known limitations

- No backend, database, Odoo connection, real payments, stock moves, manufacturing execution, accounting posting,
  email, external storage or Odoo module install. Every specialized page states this once, compactly.
- Barcode and manufacturing use seeded demo data; the manufacturing seed belongs to `company-3`, so `company-1`
  shows an honest empty state.
- The dispatch board remains deliberately unsupported until a renderer is registered.
- Universal engine views remain on engine-owned markup (see the audit table).
- The build still emits the pre-existing large-chunk advisory.
- No human visual review was performed; evidence is limited to DOM measurements and screenshots.

Phase 07 stops here. Phase 08 is not started.
