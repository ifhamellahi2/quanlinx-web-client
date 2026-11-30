# Phase 04 — Universal View Engine

Phase 04 adds a metadata-driven view engine to the QuanLinx frontend. One set of typed contracts, registries, renderers, and filters drives every demonstration model; no view-specific page code is duplicated per business object. Everything remains frontend-only with synthetic, company-aware data.

## What is included

- **Typed metadata contracts** (`src/engine/contracts.ts`) for applications, models, fields, views, workflow stages, conditions, permissions, actions, filters, records, and the data provider.
- **Zod validation with safe fallback** (`src/engine/metadata-schema.ts`). Metadata is parsed before use, cross-references (fields, line fields, conditions, workflow, sort, actions) are checked, and unsupported view types are identified instead of executed. No arbitrary JavaScript from metadata is ever evaluated.
- **Registries** (`src/engine/registries.ts`) for view renderers, field controls, and action handlers. Adding a model means declaring metadata, not writing a new page.
- **Seven shared renderers** (`src/engine/views/`): List, Form, Kanban, Calendar, Graph, Pivot, and Activity. View switching is derived from model metadata and persists filters, sort, columns, density, and the active view per model in session storage.
- **Read-first forms** with conditional visibility/requirement/read-only rules, line-item totals, and declared mock calculations. Forms are editable only when metadata permissions allow it.
- **Shared filters and formatting** (`src/engine/filters/`, `src/engine/format.ts`) with nested AND/OR groups, safe operators, and consistent PKR currency formatting and numeric precision.
- **Mock data provider** (`src/engine/mock-provider.ts`) with sorting, filtering, paging, grouping counts, create/update validation, workflow transitions, and relational resolution. All mutations are in-memory and reset on reload.
- **Ten demonstration models** (`src/engine/demo-catalog.ts`): sales orders, customers, products, inventory positions, purchase orders, CRM opportunities, invoices, employees, manufacturing orders, and activities.
- **Navigation integration** (`src/engine/EngineModelPage.tsx`) with `/data/:modelId` routes, record/new routes, `?view=` deep links, role-aware model visibility, and return-state preservation.

## UX constraints honoured

- No duplicate global search; the existing command palette remains the only global search.
- Bulk selection appears only where bulk actions are declared; no default checkboxes on other lists.
- Numeric and currency columns are right-aligned; monetary values render as `PKR …`.
- Forms open in read mode by default and only expose editing where permitted.
- No side drawer opens by default; previews are explicit user actions.
- Spectrum V1.0 tokens, responsive desktop/tablet/mobile layouts, keyboard-accessible controls, and visible focus states are retained.

## Mock-only limits

- No Odoo calls, backend services, database provisioning, or production business rules are implemented.
- Calculations, permissions, validation, and workflow transitions are simulated by the in-memory provider and are explicitly demonstration-only. Odoo remains the future authority.
- Records use synthetic Pakistani examples and `.example` domains; data is scoped by the demonstration company configuration and resets on reload.
- Unsupported view metadata renders a safe explanatory fallback rather than executing unknown renderers.

## Validation performed

- `npm run typecheck` — passed (strict TypeScript, no errors).
- `npm test` — 17 test files, 53 tests passed. Coverage includes metadata validation and cross-references, renderer selection and unsupported fallback, shared engine across models, list sorting/filtering/paging, bulk actions and selection reset, saved-view/session restoration, create/edit/validation, conditional and read-only fields, permissions, Kanban transitions and terminal stages, Calendar interactions, Pivot/Graph calculations, view switching, relational editing, group counts, provider contract arguments, and loading/empty/error states with retry.
- `npm run build` — production build succeeded. Only warnings: two Rollup comments from Zod internals and one JavaScript chunk over 500 kB (675.52 kB, gzip 205.10 kB). No build errors.
- Browser smoke check — signed in with `demo@quanlinx.example`, loaded every view type at desktop (1440×900) and mobile (390×844) sizes; all captured pages rendered without console-blocking errors.

## Screenshots

Desktop and mobile captures are in `screenshots/phase-04-review-20261130/`:

| File | View |
| --- | --- |
| `01-desktop-sales-list.png` | Sales order List with filters, sorting, and paging |
| `02-desktop-sales-form.png` | Sales order read-first Form |
| `03-desktop-sales-kanban.png` | Sales Kanban board |
| `04-desktop-sales-pivot.png` | Sales Pivot aggregation |
| `05-desktop-crm-graph.png` | CRM opportunity Graph |
| `06-desktop-activities-calendar.png` | Activities Calendar |
| `07-desktop-activity-timeline.png` | Activity timeline |
| `08-desktop-new-sales-order.png` | New sales order Form with validation |
| `09-mobile-sales-list.png` | Mobile List |
| `10-mobile-sales-form.png` | Mobile Form |
| `11-mobile-sales-kanban.png` | Mobile Kanban |
| `12-mobile-crm-graph.png` | Mobile Graph |

## Explicitly out of scope

Phase 05 and later work: live Odoo integration, real persistence, production workflow execution, and any backend/SaaS infrastructure. This phase stops at a working, fully mocked, reviewable frontend engine.
