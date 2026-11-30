# Phase 11 — Final Frontend QA and Release Candidate

This phase audits, hardens and measures the existing Phase 01–10 frontend and records the local checkpoint `QuanLinx Web Client v1.0.0-rc.1 — Frontend Edition`. It adds no new product surface, no provider implementation and no deployment work. Everything remains frontend-only: synthetic data, browser-local state, simulated permissions and no Odoo, backend, database, hosting, SaaS, payment, authentication or messaging service.

Baseline: clean Phase 10 commit `a702366`.

## Scope delivered

### 11A — Audit

Four read-only reviews covered runtime/provider consistency, security and data handling, accessibility and semantics, and bundle composition. No Critical finding was found; all High findings were fixed before the candidate. The full severity-classified ledger is in `docs/frontend-audit.md`.

### 11B — Correctness and security fixes

- Stored sessions are re-validated on restore against user status and company membership; invalid sessions are cleared (`src/providers/mock/mock-provider.ts`).
- `SessionProvider.setActiveCompany` keeps the mock session aligned with `WorkspaceProvider.setCompanyId` and invalidates cached queries (`src/providers/contracts.ts`, `src/providers/mock/mock-provider.ts`, `src/features/workspace/WorkspaceProvider.tsx`).
- Export and preview pages now use the shared `EngineProvider` instead of a direct mock import, and export lists engine models by `id` rather than the legacy `res.company` name (`src/specialized/pages/DataExportWorkspacePage.tsx`, `DocumentPreviewWorkspacePage.tsx`).
- All CSV writes use one formula-safe serializer; numeric display values are cached rather than rebuilt per cell (`src/engine/format.ts`, `src/specialized/csv.ts`).
- Relation-widget recent reads are guarded against malformed storage (`src/engine/widgets/RelationWidgets.tsx`).
- Three regression tests were added: inactive-user restore, company-sync session update, and formula-safe engine CSV.

### 11C — Accessibility fixes

- Visible 2 px focus outline with offset; darker muted and accent-ink tokens; variable-font stacks; removal of resting shadows.
- Checkbox and Toggle use `useId()`; a visible-on-focus skip link targets `main#main-content`.
- Details, limits and the explicit non-claim of formal WCAG 2.2 AA conformance are in `docs/accessibility-report.md`.

### 11D — Measured optimization

- `EngineModelPage`, its CSS and `AdministrationEngineProvider` are now lazy-loaded from `src/app/App.tsx`.
- Main JS: 954,218 → 823,779 B raw (−13.7%) and 277,465 → 243,917 B gzip (−12.1%). Main CSS: 128,606 → 99,604 B raw (−22.6%) and 23,357 → 19,090 B gzip (−18.3%).
- Throttled cold FCP: 4,932 ms baseline → 3,256 ms median steady-state after (range 3,196–3,380 ms over 3 runs).
- No warning threshold was changed, no dependency was added and no feature was removed. Full before/after tables are in `docs/performance-report.md`.

### 11E — Repeatable verification

- `npm run smoke:workflows` (`scripts/workflow-smoke.mjs`) injects fresh sessions, exercises 12 workflows A–L and asserts visible business outcomes, not just page loads.
- `npm run smoke:responsive` (`scripts/responsive-smoke.mjs`) now waits for content, checks tab activation and business text, fails on page/console/HTTP errors (except the missing favicon), and closes every context in `finally`.
- Both scripts use the installed Playwright Chromium and default to the preview at `http://127.0.0.1:4173/`.

## Validation

| Command | Result |
| --- | --- |
| `npm run typecheck` | passed |
| `npm test -- --run` | 42 files / 190 tests passed; all 187 Phase 01–10 tests preserved plus 3 regressions |
| `npm run build` | passed; only the two pre-existing Zod annotations and the unchanged >500 kB main-chunk advisory |
| `npm run smoke:responsive` | passed: 9 viewports × 7 checks, no page/console/HTTP errors |
| `npm run smoke:workflows` | passed: 12/12 workflows A–L, no page/console/HTTP errors |

## Workflows A–L

| ID | Workflow | Business outcome asserted |
| --- | --- | --- |
| A | Auth sign-in | Demo credentials reach the dashboard |
| B | POS | Open session, add product, checkout completes |
| C | Barcode | Invalid SKU rejected, valid SKU captured |
| D | Manufacturing | Operation starts and quantities are recorded |
| E | Reconciliation | Exact-amount match recorded and confirmed |
| F | Documents | Metadata-only upload appears in the library |
| G | Discuss | Mock message appears in the conversation |
| H | Planning | Event appears on the timeline |
| I | Import | Two required fields mapped, simulation recorded |
| J | Export | Formula-safe CSV downloads with expected headers |
| K | Previews | Invoice preview renders and a mock copy downloads |
| L | Customization | Admin metadata change saves |

## Screenshots

16 representative captures are in `screenshots/phase-11-review-20261130/`: mobile auth, dashboard, POS, barcode and reconciliation (390×844); tablet workspace and POS (768×1024); desktop dashboard, contacts, graph, manufacturing, documents, export, previews, customization and administration (1440×900). Each capture was checked programmatically for page errors, console errors, HTTP errors and horizontal overflow; none were found. No visual inspection was available in this session, so human review of these files is still required.

## Release state

- Version bumped to `1.0.0-rc.1` in `package.json`; `CHANGELOG.md` records the candidate.
- The commit and tag `v1.0.0-rc.1` are local only. Nothing was pushed or published.
- Odoo integration, backend work, SaaS, hosting and deployment are explicitly out of scope. See `docs/frontend-integration-readiness.md` and `docs/known-limitations.md`.
- Phase 10's `docs/phase-10.md` listed `quanlinx.applications.v1`; the implementation uses `quanlinx.mock-applications.v1`, which the Phase 11 harness uses and documents.
