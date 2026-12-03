# QuanLinx Web Client — Spectrum V2.0

QuanLinx is a **frontend-only** React + TypeScript workspace experience for Odoo Community. Spectrum V2.0 is the
current design system: warm neutral surfaces, Space Grotesk headings, Inter interface text, Hugeicons Stroke Rounded
outline icons, functional accents and restrained density.

Everything you see runs on **simulated, browser-local providers**. There is no backend, no database, no live Odoo
connection, no real messaging, payments, stock movement or accounting. Odoo remains the future authority for
business rules; this repository is the interface that will eventually sit in front of it.

- Connect — the business communication workspace (channels, direct messages, record threads, inbox, mentions,
  activities, linked records).
- Record Pulse — universal, capability-driven record accountability and communication (activity, conversation,
  changes, files).
- Universal metadata engine — List, Form, Kanban, Calendar, Graph, Pivot, Activity renderers and a field/widget
  registry.
- Finance — overview, invoice ledger, composition, transactions, reconciliation, reusable reports.
- Specialized workspaces — POS, barcode, manufacturing, reconciliation, documents, Connect, planning, import/export,
  document previews, customization.
- Settings Center, Application Center and Administration, all metadata-driven.
- Adaptive experience — desktop sidebar, tablet split layouts, and a phone/tablet four-tab shell
  (Home · Apps · Connect · You).

## Quick start

Requirements: Node.js 20+ (verified with Node 24) and npm.

```bash
npm install
npm run dev
```

The dev server prints a local URL. Sign in with a demo account (below).

### Demo accounts

| Account | Purpose |
| --- | --- |
| `demo@quanlinx.example` / `SpectrumDemo!24` | Standard sign-in |
| `samira@quanlinx.example` / `SpectrumDemo!24` | Admin sign-in; 2FA code `246810` or recovery code `QLX-RECOVERY-01` |

Password recovery: `/auth/reset-password/demo-reset-token` · Invitation: `/auth/invitation/demo-invite-7b6`.
These are deliberately public demonstration credentials; no real credentials or secrets exist in this repository.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite development server |
| `npm run build` | Type-check (`tsc -b`) plus production bundle |
| `npm run preview` | Serve the production build on `127.0.0.1:4173` |
| `npm run typecheck` | Strict TypeScript project build |
| `npm test -- --run` | Vitest suite (unit + jsdom interaction) |
| `npm run smoke:responsive` | Chromium: 9 viewports × 20 routes, overflow/console/HTTP checks |
| `npm run smoke:workflows` | Chromium: 12 business workflows A–L |
| `node scripts/spectrum-v2-phase-08-audit.mjs` | Responsive/contrast/geometry audit sweep |
| `node scripts/spectrum-v2-phase-09-3-evidence.mjs after` | Screenshot + geometry evidence (Phase 09.3) |

The browser harnesses expect a preview server on `http://127.0.0.1:4173` (override with `SMOKE_BASE_URL`) and use the
installed Playwright Chromium. Run browser harnesses separately from the unit suite to avoid documented machine-load
contention.

## Architecture

```
src/
  spectrum/        V2 tokens, layout.css, v2.css, auth styles
  responsive/      shared responsive/touch layer, compact viewport hook
  components/ui/   Layout primitives (PageHeader, ContentPanel, SplitPane, RecordList…),
                   Primitives (Button, Badge, inputs, Avatar…), Icon, charts
  layouts/         AppShell (sidebar, topbar, command palette, mobile four-tab bar, account sheet)
  pages/           Dashboard, Apps launcher, Application Center, Settings and admin pages
  engine/          Metadata contracts + schema, universal views, field/widget registry,
                   mock engine provider and demo catalog
  finance/         Finance workspace, reconciliation, reusable report table
  specialized/     Registry (layout renderers), availability, workspace provider, Connect,
                   Record Pulse, identity resolution, specialized pages
  applications/    Application metadata, dependencies, mock lifecycle, workspace seeds
  settings/        Settings metadata/provider/renderer, draft protection
  administration/  Users, roles, permission matrix, security, audit presentation
  providers/       Typed provider contracts and the mock provider composition
```

Key rules (details in `AGENTS.md`):

- Providers are typed interfaces; the UI never talks to Odoo directly. A future Odoo adapter implements the same
  contracts (see `ODOO-INTEGRATION.md`).
- Renderers are resolved from metadata: specialized pages by `layoutType`, universal views by `view.type`, fields by
  registered widgets. Unknown metadata is preserved and explained, never silently dropped.
- All mock state is browser-local and company-scoped. Frontend visibility is presentation, not security.
- Reuse `src/components/ui/Layout.tsx`, `Workspace.tsx` and `ReportView.tsx`; keep app-specific CSS to a minimum.

## Documentation

| Document | Contents |
| --- | --- |
| `docs/spectrum-v2-design-system.md` | Tokens, typography, spacing, components |
| `docs/spectrum-v2-phase-01.md` … `-09-3-mobile.md` | Phase implementation records |
| `docs/spectrum-v2-phase-09-2-connect.md` | Connect + Record Pulse architecture and limitations |
| `docs/spectrum-v2-phase-09-3-mobile.md` | Adaptive mobile/tablet decisions |
| `docs/spectrum-v2-frontend-capability-matrix.md` | Supported / partial / unsupported capabilities |
| `docs/spectrum-v2-known-limitations.md` | Standing limitations and verification gaps |
| `docs/spectrum-v2-accessibility-report.md` | Accessibility findings |
| `docs/spectrum-v2-performance-report.md` | Bundle measurements and trade-offs |
| `docs/spectrum-v2-odoo-readiness.md` | Earlier integration-readiness notes |
| `ODOO-INTEGRATION.md` | How the next agent should integrate a real Odoo installation |
| `docs/spectrum-v2-release-operations.md` | Update, rollback, database-preservation and Odoo acceptance checklist |
| `screenshots/` | Phase evidence (desktop, tablet, mobile) |

## Boundaries

Frontend-only by design: no backend, database, Odoo core changes, live integration, messaging server, payment or
inventory engines, external storage, or native app. Every operation is a labelled simulation and mock records use
`.example` domains.

No license file is currently included. Add an explicit license before public distribution if required.

## Release

Prepared as a release candidate for `https://github.com/ifhamellahi2/quanlinx-web-client`.
See the Phase 10 report for the recommended branch/tag and the safe publication procedure (history must be published
from a filtered clone because an earlier local commit accidentally contained the separate `quanlinx-website/`
project; that website is now untracked and ignored here).
