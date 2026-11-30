# QuanLinx Web Client

The QuanLinx Web Client is a frontend-only React foundation for the Spectrum V1.0 workspace. Authentication and business records are simulated with synthetic demonstration data; this project does not connect to Odoo or a customer database.

## Run locally

```powershell
npm install
npm run dev
```

The development server prints its local URL. Use `npm run build` for a production build, `npm run typecheck` for strict TypeScript checks, and `npm test` for component tests. With a production preview running on port 4173, `npm run smoke:responsive` checks nine viewport sizes for page-level overflow and browser errors, and `npm run smoke:workflows` exercises twelve browser workflows A–L with business-outcome assertions. Both scripts use the installed Playwright Chromium and accept `SMOKE_BASE_URL` as an override.

This checkout is the local `v1.0.0-rc.2` frontend release candidate. It is frontend-only; no Odoo, backend or deployment work is included.

## Explore

- **Component Lab** — interactive action, input, display, interaction, system-state, and metadata-driven Field & Widget specimens. Navigation appears in development builds only; `/dev/component-lab` and its tests remain available.
- **Contacts** — synthetic Pakistani business examples with search, status filtering, sorting, pagination, inline previews, and create/edit flows.
- **New contact** — a validated React Hook Form + Zod form saved to the in-memory mock provider.
- **Authentication** — mock sign-in, recovery, reset, invitation, activation, MFA, recovery code, session expiry, access denied, and sign-out routes.
- **Business overview** — dashboard metrics, revenue and sales category visuals, recent transactions, upcoming activities, and a period selector.
- **Application Center** — browse a metadata-driven catalog of 26 illustrative applications, filter by status/category, inspect details, review dependencies, and simulate install/update/uninstall flows. Installing or removing an application updates navigation, dashboard widgets, global search, and configuration access; nothing is really installed.
- **Universal View Engine** — open metadata-driven model workspaces from each application's Records menu. Shared renderers support List, Form, Kanban, Calendar, Graph, Pivot, and Activity views.
- **Demonstration models** — sales orders, customers, products, inventory positions, purchase orders, CRM opportunities, invoices, employees, manufacturing orders, activities, and a field/widget catalogue. Values and workflow changes are synthetic and company-aware.
- **Responsive workspace** — one shared shell across 320 px phones and 1920 px desktops: adaptive bottom navigation, safe-area-aware mobile menus and toasts, card-style metadata lists, contained wide-table scrolling, and 44 px primary touch targets.
- **Global search** — Ctrl/Cmd+K command palette for permitted applications, customers, products, documents, transactions, specialized workspaces, and actions.
- **Notifications** — categorized mock reminders, approvals, and updates with read/unread and mark-all-read interactions.
- **Administration Center** — admin-only, metadata-driven users, invitations, companies, organization structure, roles/groups, permission matrix, record-rule concepts, security/sessions and a simulated audit log. All data is browser-local and no real authorization is enforced.
- **Specialized workspaces** — eleven independently lazy-loaded mock interfaces under `/work/*`: point of sale, barcode operations, manufacturing workstation, bank reconciliation, documents, discuss, planning, data import, data export, document previews, and customization. Availability follows installed applications, enabled features and Administration permissions; every operation is labeled simulated and browser-local.

## Mock authentication

Use `demo@quanlinx.example` or `samira@quanlinx.example` with `SpectrumDemo!24`.

- `demo@quanlinx.example` demonstrates standard sign-in.
- `samira@quanlinx.example` demonstrates two-factor verification. Use code `246810` or recovery code `QLX-RECOVERY-01`.
- Use username `offline@quanlinx.example` with the demo password to demonstrate a connection error.
- Password recovery opens a demonstration reset token at `/auth/reset-password/demo-reset-token`.
- Invitation setup is available at `/auth/invitation/demo-invite-7b6`.

Mock sessions use browser storage only to demonstrate restoration; no real passwords are persisted. Sign in as `samira@quanlinx.example` for the admin-only Administration Center at `/admin/users`. This provider is explicitly simulation-only and can later be replaced by an implementation of the typed authentication contract.

All demonstration records are synthetic, use `.example` email domains, and are labeled in the interface.

The three company configurations are demonstration presets: wholesale distribution (Mehran Trading Demo), retail (Northstar Foods Demo), and manufacturing (Orbit Textile Demo). Company switching changes navigation metadata and scopes the model catalog and records; application capabilities and permissions remain mock-only.

## Architecture

- `src/spectrum/` — centralized CSS tokens and typed references to them.
- `src/responsive/` — shared responsive spacing, touch and safe-area conventions imported after the main stylesheet.
- `src/components/ui/` — accessible primitives and interaction patterns.
- `src/layouts/` and `src/pages/` — responsive shell, business dashboard, Component Lab, Application Center and demonstration routes.
- `src/applications/` — validated application metadata, dependency resolution, persisted mock lifecycle state, shared catalog UI, and the single application catalog provider.
- `src/settings/` — validated settings metadata, structured dependencies, scope-isolated versioned mock persistence, the settings provider, and the shared metadata-driven Settings Center renderer.
- `src/administration/` — validated administration metadata, versioned browser-local snapshot, effective-permission/record-rule logic, admin provider, Universal Engine adapter, and admin-only list/matrix/security screens.
- `src/specialized/` — validated specialized-interface registry, availability checks, company-isolated versioned browser-local workspace state, simulated POS/barcode/manufacturing/reconciliation/documents/communication/planning/CSV/preview/customization logic, shared route shell, and independently lazy-loaded workspace pages.
- `src/providers/contracts.ts` — typed contracts for authentication, sessions, users, companies, applications, nested navigation, workspace configurations, dashboard data, search, models, fields, records, views, actions, settings, settings center, permissions, notifications, and contacts.
- `src/providers/mock/` — in-memory demo provider. No live Odoo provider is included in this phase.
- `src/features/auth/` — authentication session state, restoration, challenge state, and sign-out handling.
- `src/features/workspace/` — current company and demonstration configuration context.
- `src/engine/contracts.ts` — typed application, model, field, view, workflow, filter, record, and data-provider contracts.
- `src/engine/metadata-schema.ts` — Zod validation, cross-reference checks, saved-view validation, and safe unsupported-metadata fallback.
- `src/engine/views/` — shared metadata-driven List, Form, Kanban, Calendar, Graph, Pivot, and Activity renderers plus view switching.
- `src/engine/fields/` and `src/engine/widgets/` — registered field controls and metadata-selected standard, relation, business, line-item, file/media, and activity widgets with visible fallbacks for unknown keys.
- `src/engine/mock-provider.ts` and `src/engine/demo-catalog.ts` — company-aware synthetic models, records, validation, paging, sorting, workflow transitions, and declarative demonstration totals.
- `src/engine/filters/`, `src/engine/conditions.ts`, and `src/engine/format.ts` — structured filters/conditions and consistent PKR numeric formatting.
- `src/types/` — provider and domain metadata types.

Phase 04 documentation, validation results, and screenshot index are in `docs/phase-04.md`; desktop and mobile captures are in `screenshots/phase-04-review-20261130/`. Phase 05's field/widget library is documented in `docs/phase-05.md` with captures in `screenshots/phase-05-review-20261130/`. Phase 06's Application Center is documented in `docs/phase-06.md` with captures in `screenshots/phase-06-review-20261130/`. Phase 07's Settings Center is documented in `docs/phase-07.md` with captures in `screenshots/phase-07-review-20261130/`. Phase 08's Administration Center is documented in `docs/phase-08.md` with captures in `screenshots/phase-08-review-20261130/`. Phase 09's specialized interfaces are documented in `docs/phase-09.md` with captures in `screenshots/phase-09-review-20261130/`. Phase 10's mobile/tablet experience is documented in `docs/phase-10.md` with captures in `screenshots/phase-10-review-20261130/` and a nine-viewport smoke check in `scripts/responsive-smoke.mjs`. Phase 11 final QA, the audit ledger, measured before/after performance, accessibility findings, integration readiness and limitations are in `docs/phase-11.md`, `docs/frontend-audit.md`, `docs/performance-report.md`, `docs/accessibility-report.md`, `docs/frontend-integration-readiness.md` and `docs/known-limitations.md`; the release checklist is in `CHANGELOG.md` and captures are in `screenshots/phase-11-review-20261130/`. Phase 12's Spectrum visual refinement, before/after captures and validation evidence are in `docs/phase-12-visual-refinement.md`, `screenshots/phase-12-before-20261130/` and `screenshots/phase-12-after-20261130/`.

Odoo remains the future authority for business rules, permissions, validation, aggregation, and workflow execution. The mock view engine does not call Odoo endpoints or claim backend compatibility. The current directory did not contain the described pilot repository, its logo, or the Spectrum guidelines PDF, so none were imported or altered.
