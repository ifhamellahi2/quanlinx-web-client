# Phase 10 — Mobile and Tablet Experience

Phase 10 refines the existing QuanLinx frontend for phones, tablets and large desktops. It reuses the Phase 01–09 shell, providers, metadata engines, Field/Widget Library, Application Center, Settings Center, Administration Center and specialized workspaces. There is no second frontend, no new design system and no new runtime dependency. Everything remains frontend-only: synthetic data, browser-local state, simulated permissions and no Odoo, backend, database, hosting, SaaS, payment, authentication or messaging service.

## Responsive conventions

Centralized tokens and guardrails live in `src/responsive/responsive.css`, imported after `src/index.css` from `src/main.tsx`. The existing three-breakpoint CSS is retained and refined with explicit viewport ranges:

| Range | Treatment |
| --- | --- |
| 320–374 px | Compact auth/dashboard padding, shortened breadcrumb, reduced metric type |
| 375–479 px | Phone metrics and forms, 44 px primary controls |
| 480–639 px | Wider phone panels, taller metric cards |
| 640–1023 px | Tablet grid compaction, 24 px workspace padding |
| 1024–1279 px | Compact desktop content grid |
| 1280–1535 px | Centered 1440 px content |
| 1536 px and above | Centered 1680 px content |

Shared tokens: `--workspace-padding` (16 px mobile, 24 px from 640 px), `--touch-target` (44 px) and `env(safe-area-inset-*)` buffers for the fixed bottom navigation, toasts and auth screens. Utility classes (`.contained-scroll`, `.mobile-only`, `.desktop-only`, `.responsive-stack`) are available but not used to duplicate views. Reduced-motion rules apply to dialogs, popovers and toasts. Zoom is never disabled.

## Scope delivered

### 10A — Shell, navigation, auth and dashboard

- `src/layouts/AppShell.tsx`: the exported pure helper `resolveMobilePrimaryItems` derives exactly three primary bottom-navigation links from installed, enabled navigation metadata. Home/Sales/Inventory are preferred when available; Contacts and Apps are fallbacks. Company and navigation context remain in the same provider tree at every viewport. The More menu now filters companies by allowed IDs and mirrors Profile details, Workspace preferences, Settings and Sign out, including the existing settings dirty guard. Its trigger has an explicit accessible name.
- `src/index.css` and `src/responsive/responsive.css`: portaled selects, menus, popovers, tooltips and dialogs are clamped to the viewport with scrollable max-heights; toasts clear the bottom navigation and safe area. Auth cards work full-width from 320–1023 px without the desktop introduction panel, with 44 px controls and readable errors. Settings categories become a full-width horizontal selector at narrow widths.
- `src/pages/DashboardPage.tsx`: the revenue SVG has a value-bearing accessible name; metrics, chart labels and panels remain legible at phone widths.

### 10B — Universal views, fields and widgets

- `src/engine/contracts.ts` and `metadata-schema.ts`: optional, strictly validated `mobileList` metadata (`titleField`, `subtitleField`, `referenceField`, `valueField`, `statusField`, `dateField`, `hiddenFields`, `action`) with cross-reference checks. Existing metadata parses unchanged.
- `src/engine/demo-catalog.ts`: mobile presentation hints for sales orders, customers, inventory positions and manufacturing orders.
- `UniversalListView.tsx` places `data-mobile-role` attributes on the existing cells, so one DOM tree becomes a prioritized record card at 600 px and below (title, subtitle, reference, value, date, status, hidden fields). No row-selection checkboxes or second search bar were added.
- `engine.css`: role-based card hierarchy, 44 px primary controls, readable chart legends, contained scrolling for line items, graphs, pivots, calendar and Kanban, a viewport-clamped column menu, and `contain: paint` on the Kanban scroller so wide columns cannot expand the mobile layout viewport.
- `UniversalFormView.tsx` gains stable form/advanced-section names; `UniversalKanbanView.tsx` exposes an explicit stage-select label that still goes through provider workflow validation; `FieldControl.tsx` adds `inputMode`, `autoComplete`, `spellCheck` and `enterKeyHint` for virtual keyboards without changing values or validation. Agenda, timezone bucketing and readable data-table equivalents in Calendar, Activity, Graph and Pivot are preserved.

### 10C — Application, Settings and Administration Centers

- `administration.css` and `PermissionMatrixPage.tsx`: at 640 px and below the permission matrix becomes stacked, labelled permission cards using `data-label`. Direct, inherited and effective values, source text, role/company filters and confirmation guards are unchanged. Non-permission tables scroll inside their container.
- `index.css`: Settings category navigation remains a scrollable, context-preserving horizontal selector with 44 px mobile targets; dialogs and multi-select layers stay within the viewport.

### 10D — Specialized workspaces

- `specialized.css` and `PosWorkspacePage.tsx`: one shared CSS layer adapts all eleven lazy-loaded workspaces. POS becomes a focused single-column flow with a contained cart and persistent totals; barcode entry is prioritized with large input and clear feedback; manufacturing prioritizes the current operation and validated transitions; reconciliation, documents, discuss, planning, import/export, previews and customization get bounded scrolling, reachable actions and 44 px controls. The stale print selectors were corrected to the current `.sidebar` / `.topbar` classes. No workspace logic, availability rule or simulated hardware limitation changed.

### 10E — Verification and evidence

- Five new tests cover adaptive mobile navigation, mobile-list metadata validation, mobile roles on real table cells, and the form accessible name regression. All 182 pre-existing tests remain.
- `scripts/responsive-smoke.mjs` (`npm run smoke:responsive`) checks nine viewports × seven route/view combinations for page-level overflow and page errors against a production preview. It passed.
- Representative captures are indexed below. They were checked programmatically for page errors and horizontal overflow, not visually reviewed.

## Screenshots and smoke check

Production preview was served at `http://127.0.0.1:4173/`. Playwright signed in with synthetic demo credentials, enabled the two feature flags in browser-local settings so barcode and manufacturing routes were reachable, and captured 36 full-page images in `screenshots/phase-10-review-20261130/`.

| Files | View |
| --- | --- |
| `01-mobile-auth.png`, `02-mobile-dashboard.png`, `03-mobile-navigation.png` | Phone sign-in, business overview, More menu |
| `04-mobile-list.png` — `08-mobile-reporting.png` | List, Form, Kanban, Calendar and Graph |
| `09-mobile-application-center.png` — `11-mobile-dialogs.png` | Application Center, Settings and a dialog |
| `12-mobile-pos.png` — `19-mobile-previews.png` | POS, barcode, reconciliation, documents, discuss, planning, import and previews |
| `20-tablet-workspace.png` — `22-tablet-manufacturing.png` | 768 px workspace, POS and manufacturing |
| `23-desktop-workspace.png` | 1440 px desktop workspace |
| `24-mobile-administration.png`, `25-mobile-permission-management.png` | Admin list and permission cards |
| `26-auth-forgot-password.png` — `36-auth-sign-out.png` | All eleven auth screens at 390 px |

Viewport matrix: 320×640, 375×812, 390×844, 430×932, 768×1024, 1024×768, 1280×800, 1440×900 and 1920×1080. No page errors were emitted and no page-level horizontal overflow was found. The wide Contacts table, Settings category strip, Kanban columns, line items, graphs, pivots and document previews scroll inside their own bounded containers by design.

## Validation

- `npm run typecheck` — passed with strict TypeScript.
- `npm test -- --run` — 42 test files and 187 tests passed. All 182 Phase 01–09 tests remain intact; five new Phase 10 tests cover adaptive navigation, metadata validation, mobile cell roles and form naming.
- `npm run build` — passed. Warnings remain the two pre-existing Zod Rollup comment annotations and the existing Vite advisory for the main chunk above 500 kB; no threshold was changed. Final assets: `assets/index-BhprVFu0.js` 954.22 kB / gzip 278.00 kB and `assets/index-BDXEPi6w.css` 128.61 kB / gzip 23.60 kB, versus the Phase 09 baseline of 951.13 kB / gzip 277.20 kB and 118.95 kB / gzip 21.72 kB. All eleven specialized JS chunks remain lazy-loaded. No dependency was added.
- `npm run smoke:responsive` — passed across nine viewports and seven checks each against the production preview.

## Limitations

- Screenshots were captured and checked programmatically only. Visual inspection by a human or vision-enabled step was unavailable in this session, so perceptual polish is not verified.
- WCAG 2.2 AA is the design target; automated tests cover semantic names, roles and touch sizing, but no formal conformance audit or screen-reader session was performed. Full conformance is not claimed.
- Wide analytical tables, Kanban boards, timelines and document previews intentionally scroll within their containers on small screens; they are not reflowed into a different implementation. This is a deliberate smaller-workspace limitation.
- `mobileList.action` is declarative metadata only; it does not hide or reorder actions.
- Camera, payment terminals, gateways, fiscal devices, real file storage, message delivery, Odoo integration and real authorization remain outside this frontend-only phase.

## Reset and continuity

Phase 10 adds no new persisted keys. Existing browser-local keys (`quanlinx.settings.v1`, `quanlinx.mock-applications.v1`, `quanlinx.administration.v1`, `quanlinx.specialized.v1` and `quanlinx.mock-auth.session`) behave exactly as in Phases 06–09. The work is committed locally and has not been pushed. Phase 11 is not started.
