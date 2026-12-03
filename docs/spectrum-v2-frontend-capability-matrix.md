# Spectrum V2 — Frontend Capability Matrix (Phase 09 final)

Legend: **Supported** = implemented and regression-tested in the frontend; **Simulated** = supported against the
mock providers only, no real effect; **Partial** = visible with honest limits; **Unsupported** = preserved/explained,
not implemented. Nothing here is evidence of live Odoo compatibility — all synthetic compatibility is frontend-only.

## Interfaces

| Area | Status | Notes |
| --- | --- | --- |
| Auth (sign-in, create account, sign-out, invitation, activation, recovery, reset, verification, session expiry, access denied) | Supported (simulated) | Mock session lifecycle, protected routes, honest capability claims |
| Application shell | Supported | Dynamic metadata-driven sidebar, collapsed state, breadcrumbs, no company selector, account menu with workspace switching |
| Command palette / search | Supported (mock search) | Grouped results, keyboard model, mobile-adapted |
| Notifications | Supported (mock) | Read/unread, mark-all, deep links |
| Dashboard | Supported (mock data) | Metrics, dot-matrix chart, transactions, dialog preview |
| Universal List / Form / Kanban / Calendar / Graph / Pivot / Activity | Supported (mock engine) | Metadata-driven; engine-owned markup (documented exception), registered widgets, filters, saved views, bulk actions, stage selects instead of drag-and-drop |
| Field widgets | Supported per registry | Text/number/money/date/selection/relation/tags/files/line-items/business widgets; unsupported widgets show a visible fallback preserving the raw value |
| Finance overview/ledger/composition/detail/transactions/reports | Supported (simulated) | Presentation-only totals; no posting; Phase 04 experience preserved |
| Bank reconciliation | Supported (simulated) | Match/partial/difference/confirm-undo; no journal posting |
| Specialized reports | Partial | Reusable `ReportView`/`ReportTable` render supplied metadata and final values; no report engine, no claims that named Odoo reports exist |
| POS | Supported (simulated) | Session, cart, discount/tax, checkout, hold/resume, returns; no payment, drawer or stock movement |
| Barcode | Supported (simulated) | Enter keyboard-wedge + manual entry, duplicate check, undo, completion; no hardware |
| Manufacturing | Partial | Work operations, stages, progress, quantities, maintenance note; orders/materials/BOM honestly absent |
| Documents | Supported (metadata-only) | Folders, tags, preview, rename/move/archive; no file storage |
| Discuss / Planning | Supported (mock) | Channels/messages/read state; timeline with overlap rejection |
| Import/export | Supported (simulated) | In-browser CSV, mapping, validation, formula-safe serialization |
| Document previews | Supported (presentation) | Print-friendly mock layouts |
| Customization (Field Studio-style) | Partial | Metadata-only preview with save/discard/restore; no Odoo Studio replacement |
| Settings & Administration | Supported (mock) | Dynamic application settings, members, invitations, roles matrix, security/audit presentations |

## Dynamic frontend acceptance (§11)

| # | Requirement | Evidence |
| --- | --- | --- |
| 1 | Unknown application appears in navigation | `AppShell.responsive.test.tsx` (field-service synthetic), dynamic Apps folder tests |
| 2 | New menus/submenus display dynamically | Navigation provider resolves enabled items from metadata; sidebar/nav tests |
| 3 | Unknown model uses universal List/Form | `synthetic-stress.test.tsx` (`stress.ledger.entry`) |
| 4 | Additional fields use registered widgets | `UniversalFormView.test.tsx`, widget registry tests, settings FieldControl usage |
| 5 | Relational fields render | Many2one widget tests, relation options in engine provider |
| 6 | Metadata-defined actions discoverable | Action registry tests; unsupported interface pages list declared actions |
| 7 | New standard views inherit Spectrum styling | Token remapping + audit sweep includes dynamic app routes (`/apps/equipment-rental/configure`) |
| 8 | App settings appear in Apps folder | `SettingsCenterPage.test.tsx` (equipment-rental configure) |
| 9 | Registered specialized renderer reused by another application | `registry.test.ts` (layout reuse by unknown application id) |
| 10 | Unknown specialized interfaces discoverable | `UnsupportedInterfacePage` preserves actions/data/device info; dispatch-board route |
| 11 | Mobile layouts inherit adaptive behavior | Shared touch layer + audit sweep across 11 viewport scenarios incl. dynamic app routes |
| 12 | Company/permission restrictions respected | Provider tests (company isolation, role gating, feature flags) |

These are synthetic frontend verifications. **They do not prove live Odoo compatibility.**

## Explicitly not implemented

Backend, database, live Odoo integration, real authentication, payments, stock moves, manufacturing execution,
posting, email, external storage, real hardware, Odoo core changes, production authorization (frontend visibility
restrictions are presentation only).

## Communication and accountability (Phase 09.2)

| Area | Status | Notes |
| --- | --- | --- |
| Connect workspace (rail groups, unread, search, header) | Supported (simulated) | Provider-driven conversations; no delivery |
| Business inbox / mentions / activities / following | Supported (mock) | Activities derive from mock notifications; mentions from mock messages |
| Message composer, replies, mentions, record sharing, attachments | Supported (simulated) | Metadata-only attachments; typed record references validated before navigation |
| Record Pulse (activity, conversation, changes, files) | Supported (simulated, capability-driven) | Four tabs, accountability summary, internal notes, honest unavailable states |
| Optional accountability columns | Supported via synthetic metadata fixture | `/dev/accountability`; not forced onto real models |
| Real messaging, activity engine, tracking audit, attachments, permissions | Unsupported | Supplied by Odoo in the integration phase |
