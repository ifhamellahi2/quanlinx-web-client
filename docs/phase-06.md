# Phase 06 — Application Center

Phase 06 extends the existing Phase 03 Application Center into a complete, reusable, metadata-driven application catalog. The catalog, lifecycle flows, dependency contracts, and workspace integration are frontend-only simulations backed by synthetic metadata and browser storage. Nothing installs real modules, calls Odoo, provisions databases, or changes company/user records.

## What is included

- **Shared application layer** (`src/applications/`): typed contracts, Zod-validated catalog metadata, dependency resolution, persisted mock state, verified Hugeicons mappings, shared UI, and an application provider. The legacy `ApplicationProvider` is now an alias of `ApplicationCatalogProvider`, so there is only one implementation.
- **Illustrative catalog** (`src/applications/catalog.ts`, `workspace-seed.ts`): 26 validated entries — Sales, CRM, Contacts, Inventory, Purchases, Accounting, Invoicing, Manufacturing, Employees, Attendance, Time Off, Recruitment, Payroll, Point of Sale, Projects, Timesheets, Expenses, Maintenance, Documents, Quality Management, Barcode, Reporting, Calendar, Discuss, Fleet, and the platform capability Studio. Each entry declares category, description, icon/accent, publisher, versions, dependencies, supported models/views, navigation, settings, features, compatibility, role requirements, release notes, and dashboard widgets. Additional custom/third-party entries can be represented by supplying the same validated metadata.
- **Lifecycle and dependency contracts** (`contracts.ts`, `dependencies.ts`, `provider.ts`): Available, Installed, Installing, Installation failed, Update available, Updating, Update failed, Uninstalling, Uninstallation failed, Unavailable, and Incompatible states. Required/optional, missing/installed/incompatible/circular, dependent-app, and conflict reports produce understandable pre-install, update, and uninstall explanations. Install/update/uninstall operations enforce mock roles, plan required add-ons, prevent duplicates and concurrent requests, simulate failures, and record state in `quanlinx.mock-applications.v1`.
- **Catalog UI** (`src/pages/ApplicationCenterPage.tsx`, `src/applications/ui.tsx`): status tabs, category chips, standalone outline icons, concise descriptions, status badges, Install/Configure/Update actions, functional accents, warm paper surfaces, and thin borders. AppShell's global search remains the only search control; tabs/chips provide contextual filtering. Loading skeletons, empty catalog, no matches, connection-error simulation, and restricted-administration states are implemented.
- **Details and configuration** (`ApplicationDetailPage.tsx`, `ApplicationConfigurePage.tsx`, `src/app/App.tsx`): full-page detail view with description, category, version/update information, publisher, dependencies, compatibility, features, access, and actions — no side drawer. Reusable `/apps/:applicationId/configure` route works for every installed application. Detailed settings previews are limited to Sales, Inventory, Accounting, and Manufacturing; all other installed applications show a metadata access notice because the full Settings Center belongs to Phase 07. Browser-only toggles persist in `quanlinx.mock-app-settings.v1`.
- **Dynamic workspace integration** (`src/providers/mock/mock-provider.ts`, `src/engine/mock-provider.ts`, `DashboardPage.tsx`): install/remove updates navigation, engine model visibility, workspace configuration application IDs, global-search records/actions, dashboard widget visibility, company settings, and user-menu visibility. Installation, feature enablement, and user permissions remain separate concepts.
- **Lifecycle dialogs** (`src/applications/ui.tsx`): centered Radix dialogs review requirements, dependencies, add-ons, version changes, and uninstall warnings; show progress, success, and failure; support cancellation, duplicate prevention, and failure simulation. Destructive styling appears only on the final uninstall confirmation.

## UX constraints honoured

- Spectrum V1.0 tokens, Space Grotesk headings, Inter text, and verified Hugeicons Stroke Rounded identifiers; no decorative icon containers or gradients.
- Reused the AppShell search and existing provider contracts; no duplicate search control, no second application-center implementation, no new dependency, and no side drawer.
- Responsive desktop/tablet/mobile layouts with 44px touch targets on small screens; mobile detail page measured `scrollWidth === viewport` at 390px.
- Mock environment banners and copy state clearly that no real installation, settings change, or business data change occurs. Frontend permission metadata is a demonstration, not authorization.

## Validation performed

- `npm run typecheck` — passed (strict TypeScript, no errors).
- `npm test` — 26 test files, 112 tests passed. Phase 04/05 tests remain included. New coverage includes metadata validation, catalog rendering/filtering/details, install review/progress/success/failure/duplicates, dependency resolution, circular dependencies, updates, uninstall restrictions, role gating, company-specific visibility, navigation/search/configuration integration, state persistence/restoration, and dynamic dashboard widgets.
- `npm run build` — production build succeeded. The only warnings are two Rollup comment annotations from Zod internals and one JavaScript chunk above Vite's 500 kB advisory threshold (`assets/index-B5wtuT42.js`, 781.06 kB / gzip 234.10 kB). No build errors and no new dependencies.
- Browser smoke check — signed in with `demo@quanlinx.example`, opened the catalog, application details, install review dialog, configuration preview, and the same catalog/detail pages at 390×844. Zero blocking console, page, or HTTP errors on the final run (the browser's default favicon 404 appears only on a cold first load).

## Screenshots

Desktop and mobile captures are in `screenshots/phase-06-review-20261130/`:

| File | View |
| --- | --- |
| `01-desktop-application-catalog.png` | Desktop catalog with tabs, chips, and cards |
| `02-desktop-application-details.png` | Full-page application details |
| `03-desktop-install-review-dialog.png` | Centered install review dialog |
| `04-desktop-configuration-preview.png` | Sales configuration preview |
| `05-mobile-application-catalog.png` | Mobile catalog |
| `06-mobile-application-details.png` | Mobile application details |

## Known limitations and explicitly out of scope

- All lifecycle operations, versions, compatibility checks, permissions, and settings are mock metadata; no module is downloaded, enabled, or installed on a real system.
- Custom/third-party applications are supported by adding validated metadata entries; there is no in-app custom-app creation form in this phase.
- Detailed configuration previews exist only for Sales, Inventory, Accounting, and Manufacturing; other applications keep the reusable Configure route and metadata contract without a settings specimen until Phase 07.
- Installation and state persistence use browser `localStorage` only; clearing browser data resets the demonstration state.
- No Odoo integration, backend service, database provisioning, SaaS infrastructure, real module installation, or Settings Center was added.
