# Phase 09 — Specialized Business Interfaces

Phase 09 adds an extensible registry of eleven specialized, task-oriented workspaces on top of the existing Spectrum V1.0 shell, Universal View Engine, Field/Widget Library, Application Center, Settings Center and Administration Center. It remains strictly frontend-only: every record, calculation, workflow transition and store operation is synthetic and held in browser-local storage. No Odoo endpoint, backend, database, payment gateway, message delivery, camera, fiscal device or authorization enforcement is involved.

## Scope delivered

- **Validated registry and metadata** (`src/specialized/contracts.ts`, `schema.ts`, `metadata.ts`, `registry.ts`): each definition carries a stable ID and module ID, label/description/group, application and route, required applications/features/permissions, layout type, action list, data requirements, device layouts, loading behavior and fallback behavior. Zod rejects malformed metadata, duplicate IDs and duplicate routes. The shipped catalog contains eleven entries; resolution is possible by ID or by route.
- **Availability provider** (`provider.ts`, `navigation.ts`): checks configured applications via `getConfiguredApplicationIds`, setting values through the existing settings provider, and effective permissions through `providers.administration.getEffectivePermissions`. Missing requirements are returned as explicit, readable reasons. `visibleSpecializedInterfaces` drives navigation and global search so unavailable workspaces disappear from the shell. `inventory.barcode.enabled` and `manufacturing.workOrders.enabled` begin disabled and must be enabled in Settings before their workspaces appear; `customization` requires an Administration permission.
- **Independently lazy-loaded routes** (`SpecializedRoute.tsx`, `loaders.ts`, `App.tsx`): the shell owns exactly one wildcard route under the protected shell; a shared gate resolves the path to the registry, checks availability, shows skeleton loading and load failures, then dynamically imports only the selected workspace. No specialized route logic is hard-coded throughout `AppShell`. Each of the eleven pages produces its own JS chunk.
- **Provider integration** (`src/providers/contracts.ts`, `src/providers/mock/mock-provider.ts`, `src/layouts/AppShell.tsx`): two typed provider keys (`specialized`, `specializedWorkspace`) are filled by mock implementations. An available-workspaces navigation group is injected into role-aware navigation, and a `Specialized` global-search category joins the single command palette and its category order. The Universal View Engine remains the default for record workspaces; specialized pages are opt-in interfaces, not replacements.
- **Versioned, company-isolated state** (`domain.ts`, `state.ts`, `workspace-provider.ts`): a `quanlinx.specialized.v1` snapshot holds POS sessions/orders/returns, barcode scans, work operations, reconciliation lines/entries, documents/folders, conversations/messages, planning events, import results and a customization config. Wrong-version or malformed storage falls back to seed data. Mutations clone and validate state, scope records by company, and expose simulated results only.
- **Point of sale** (`pages/PosWorkspacePage.tsx`, `operations.ts`): mock register sessions, product/customer search, cart with per-line discount and tax, split/cash/card/bank-transfer payment entries, change and shortfall calculation, held-order resume, simulated failure injection, checkout and returns limited to the original order quantity.
- **Barcode operations**: keyboard-wedge entry (no camera), product lookup, incoming/outgoing/transfer/count operations, location/batch/serial selection, unknown and duplicate scan validation, undo, and explicit simulated completion that does not move stock.
- **Manufacturing workstation**: operator and manager views of mock work operations, allowed status transitions (assigned → in progress → paused/done), produced/rejected/scrap quantities validated against the target, and simulated maintenance requests.
- **Bank reconciliation**: journal/statement selection, candidate invoices/bills/payments, suggestion and partial matching, rounded difference calculation, confirmation blocked while a difference remains, and undo. No accounting entry is posted.
- **Documents and communication**: folder/tag library with simulated upload metadata, unsafe upload classification, preview/archive/restore; mock channels, direct messages and record discussions with mentions and attachment metadata. No file is stored server-side and no message is delivered.
- **Planning, import/export and previews**: daily/weekly resource timeline with mock conflicts and resolution; CSV parsing with quoted fields and CRLF support, malformed-row reporting, formula-neutralizing export (`'` prefix for `=`, `+`, `@`, control characters) while preserving plain negative numbers; print-friendly sales/purchase/delivery/receipt/report layouts.
- **Customization preview**: metadata-driven field/view/menu preview with hidden/required/read-only/hidden-field controls, save/discard/restore-defaults and the existing unsaved-changes guard. It stores preview metadata only and never changes engine metadata or runtime behavior.
- **Responsive behavior**: one shared set of Spectrum primitives and tokens (`specialized.css`), stacked table/card layouts at narrow widths, existing 44px touch targets, scrollable tables inside bounded containers, and print rules for previews. No new dependency was added.

## Screenshots and smoke check

Production preview was served at `http://127.0.0.1:4173/`. Playwright signed in as `samira@quanlinx.example` with `SpectrumDemo!24` and verification code `246810`, enabled the two feature flags in browser-local settings so all eleven routes were reachable, then opened desktop (1440×960) and mobile (390×844) workspaces. No page errors were emitted, and `document.documentElement.scrollWidth` matched the viewport width on all 16 checked routes.

Captures are in `screenshots/phase-09-review-20261130/`:

| File | View |
| --- | --- |
| `01-desktop-pos.png` — `11-desktop-customize.png` | All eleven workspaces at 1440px, in registry order |
| `12-mobile-pos.png` — `16-mobile-import.png` | POS, barcode, reconciliation, documents and import at 390px |

These images were captured and checked programmatically for page errors and horizontal overflow. No visual inspection by a human or vision-enabled step was performed in this session.

## Validation

- `npm run typecheck` — passed with strict TypeScript and no errors.
- `npm test -- --run` — 41 test files and 182 tests passed. The 160 Phase 01–08 tests remain intact; 22 new Phase 09 tests cover catalog validation and duplicate/malformed rejection, availability gates and feature-dependent navigation, lazy-route loading and disabled/unknown routes, POS calculations/checkout/returns, barcode resolution and scan validation, work transitions and production quantities, reconciliation differences, CSV parsing and formula safety, company isolation and customization persistence.
- `npm run build` — production build succeeded. Warnings are the two pre-existing Zod Rollup comment annotations and the existing Vite advisory for the main chunk above 500 kB. Final assets include `assets/index-Xiz5ULmh.js` 951.13 kB / gzip 277.20 kB and `assets/index-CXumw-8N.css` 118.95 kB / gzip 21.72 kB. Lazy specialized chunks: `PosWorkspacePage` 10.18 kB / gzip 3.15 kB, `DocumentsWorkspacePage` 6.56 kB / 2.28 kB, `ReconciliationWorkspacePage` 5.94 kB / 1.99 kB, `ManufacturingWorkspacePage` 5.61 kB / 1.94 kB, `DataImportWorkspacePage` 5.29 kB / 2.04 kB, `CustomizationWorkspacePage` 5.16 kB / 1.74 kB, `PlanningWorkspacePage` 5.16 kB / 2.08 kB, `DocumentPreviewWorkspacePage` 5.14 kB / 1.91 kB, `BarcodeWorkspacePage` 4.97 kB / 1.83 kB, `DiscussWorkspacePage` 4.35 kB / 1.72 kB, `DataExportWorkspacePage` 3.82 kB / 1.52 kB, plus shared `csv` 1.14 kB / 0.67 kB and `useMutation` 2.29 kB / 0.94 kB. No new dependency was added.

## Reset and limitations

To reset this phase's browser-local data, remove the `quanlinx.specialized.v1` localStorage key. Feature flags live in the existing `quanlinx.settings.v1` key and application/role state in their respective Phase 06/08 keys.

- Barcode entry uses typed keyboard input only; no camera, scanner hardware or label printer is accessed.
- POS payments, terminals, gateways, fiscal devices and receipts are simulated; no money moves and no accounting or stock entry is created.
- Manufacturing, reconciliation, import/export, documents, messages and customization affect mock state only. No stock, ledger, file or record is changed in a backend.
- Messages and attachments are browser-local metadata; no email, notification or real-time delivery occurs.
- Unsafe file uploads are classified and never rendered as active content.
- Customization previews metadata changes; it does not alter the Universal View Engine, permissions or validation rules.
- No Odoo integration, database provisioning, hosting, subscription, SaaS account, real authorization or permission enforcement is implemented.
