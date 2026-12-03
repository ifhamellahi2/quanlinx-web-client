# Spectrum V2 Phase 06 — Settings Center, Application Center and Administration

Phase 06 turns Settings into the single metadata-driven control surface for workspace, personal, application and administration configuration. It is frontend-only: no backend, database, real authorization, email delivery, module download, Odoo call or Odoo core change was added. Mock state lives in browser storage.

- Branch: `feature/spectrum-v2`
- Baseline: `f88f224` / `spectrum-v2-phase-05-local`
- Scope: Settings Center, Application Center, application configuration, administration presentation
- Not started: Phase 07

## Capability matrix

| Area | Implemented capability | Evidence / limit |
| --- | --- | --- |
| Settings landing | Company configuration, installed applications, members, access and security destinations with compact cards | `SettingsCenterPage.tsx`; landing test |
| Settings navigation | Workspace / Personal / Applications groups, Admin destinations, dynamic Apps folder | `SettingsNavigation.tsx`; dynamic-folder test |
| Local search | Matches app name, label, category, description and business terms; routes to the owning destination | Search test; no external or AI search |
| Universal renderer | Text, long text, number, toggle, select, radio, relation, date, file, image, multi-select, feature and unsupported widgets | `SettingsField.tsx`; shared `FieldControl` |
| Scope and precedence | Installation, company and personal scopes; one scope label per section/group, not per field | General and app configuration tests |
| Progressive disclosure | Essential groups visible, advanced groups collapsed; admin-only categories restricted | Advanced-category and dirty-state tests |
| Dependencies and visibility | Field visibility, required, read-only, warnings and prerequisite features evaluated from metadata | Conditional-field test; `dependencies.ts` |
| Unsupported metadata | Unknown widget keeps its definition and stored value and renders an explicit unsupported panel | `advanced.extension.custom`, `rental-week-grid` |
| Save / reset | Save, discard, per-field reset only when modified, category reset, validation focus, success/failure feedback | Draft, modified-field and simulated-failure tests |
| Application Center | Catalog inside Settings with search, status tabs, categories, 28 entries, consistent cards and lifecycle actions | `ApplicationCenterPage.tsx`; catalog tests |
| App lifecycle | Install, update, remove, dependencies, restricted roles, duplicate/concurrent protection, failure simulation | `applications/provider.test.ts`; dialogs |
| Dynamic apps | Install adds configuration/navigation; removal removes it; no hardcoded nav registry | `SettingsNavigation.tsx`; install/remove test |
| Second synthetic app | `equipment-rental` metadata-only fixture with a widget the client does not implement | Equipment Rental configuration test |
| Members | Engine-backed Members list with search, filter, sort, details, edit, activate/deactivate and invitations | `AdministrationPage.tsx`; admin tests |
| Invitations | Pending/accepted/expired/cancelled states, focused create/edit form, mock resend/cancel | Administration engine; no email is sent |
| Roles / permissions | Roles, groups, grants, effective-access preview, company scope and record-rule links | `PermissionMatrixPage.tsx`; grant test |
| Security | Status flags, mock sign-in history, session termination, permission link | `SecurityPage.tsx`; no secrets rendered |
| Profile / companies / audit | Existing metadata/administration records preserved and linked from Settings | No new organization backend |
| Field Studio | Remains in Settings and reads custom-field metadata only | No standalone sidebar entry |
| Responsive | 7 required widths, mobile category selector, no horizontal overflow | `measurements.json` |

## Information architecture

Settings is reachable only through the bottom account menu. The sidebar keeps business applications and records; Settings, Application Center, Administration, Field Studio and technical configuration are excluded from it.

- **Workspace:** General, Company preferences, Companies, Members, Invitations, Roles & permissions, Security, Advanced configuration, Audit history
- **Personal:** My profile, Personal preferences, Language & regional, Notifications, Account security
- **Applications:** Application Center plus a dynamic folder listing every installed application configuration

Admin destinations appear only for the administrator role. Direct navigation to a restricted category shows a restricted state without inventing access.

## Metadata and rendering flow

1. `src/settings/metadata.ts` defines categories, sections, groups, fields, scopes, roles, dependencies, warnings and actions.
2. `src/settings/provider.ts` filters categories by installed applications, evaluates role restrictions and returns category views and values.
3. `SettingsCenterPage.tsx` loads categories, values and the active category, evaluates fields, keeps a draft and handles save/reset/validation.
4. `SettingsNavigation.tsx` derives the rail, search index, mobile selector and Apps folder from the same category list.
5. `SettingsField.tsx` maps setting types to shared engine widgets and renders unsupported metadata explicitly.

No application-specific React page is required for configuration. `ApplicationConfigurePage` only supplies the route parameter to the universal page.

## Application Center and lifecycle

- Catalog, status tabs and category filters live inside the Settings rail; there is no separate workspace configuration panel.
- Cards show only metadata: icon, name, description, category, publisher, version/update state and contextual action.
- Install/remove/update dialogs review dependencies, compatibility, restricted roles and consequences. Destructive styling is limited to removal confirmation.
- Install and removal update settings destinations, navigation, search and engine model visibility through the existing mock provider.
- Connection failure and operation failure simulation are confined to development controls.

## Administration

Administration is presented inside the shared Settings frame rather than as a second sidebar hierarchy.

- Members, invitations, companies, roles, groups and audit remain engine-backed records using universal list/form/status components.
- Members expose name, email, role, company access, invitation status and lifecycle actions.
- Invitations distinguish pending, accepted, expired and cancelled states and state clearly that no email or token is real.
- Permissions separate application access, groups, model permissions, company scope and effective access; direct grants can be changed and previewed.
- Security shows mock posture and sign-in history only; no password, token or real second factor is displayed.

## Field Service and Equipment Rental verification

Field Service remains the primary installed synthetic app. Equipment Rental is a second isolated fixture added to the catalog, workspace seed and settings metadata specifically to prove universality:

- It is installed for `company-1` through the existing seed.
- Its settings render through the same universal page and controls.
- `rental-week-grid` is intentionally unsupported and remains discoverable with its value preserved.
- No `EquipmentRentalSettingsPage` or app-specific React route exists.

## Acceptance scenarios

| # | Scenario | Result |
| --- | --- | --- |
| 1 | Settings landing exposes workspace, personal and application destinations | Pass |
| 2 | Local search finds a business term and routes to the owning app configuration | Pass |
| 3 | Field Service conditional fields appear from metadata | Pass |
| 4 | Equipment Rental renders with no app-specific page | Pass |
| 5 | Unsupported widget stays visible with a raw-value fallback | Pass |
| 6 | Dynamic Apps folder lists installed applications | Pass |
| 7 | Mock install adds an app destination; removal removes it | Pass |
| 8 | Unknown application route shows an explicit unavailable state | Pass |
| 9 | Non-admin direct access to restricted settings is denied | Pass |
| 10 | Only modified fields show the modified marker and reset action | Pass |
| 11 | Dirty draft is guarded, discard restores values, simulated failure keeps the draft | Pass |
| 12 | Admin member lifecycle, permission grant and security views work | Pass |

Primary regression files:

- `src/settings/SettingsCenterPage.test.tsx`
- `src/administration/AdministrationPage.test.tsx`
- `src/pages/DashboardPage.test.tsx`
- `src/applications/provider.test.ts`
- `src/pages/ApplicationCenterPage.test.tsx`
- `src/engine/views/UniversalViews.test.tsx`
- `src/engine/EngineModelPage.test.tsx`
- `src/engine/views/UniversalListView.test.tsx`
- `src/engine/views/UniversalFormView.test.tsx`

## Phase 05 view audit

The universal engine remains intact. Regression coverage explicitly exercises:

| View | Check |
| --- | --- |
| List | Shared list, search/filter/sort and model switching |
| Form | Metadata form creation, required fields and read-first record page |
| Kanban | Stage grouping, accessible stage control and terminal-stage exclusion |
| Calendar | Category filtering and timezone-labelled event detail |
| Graph | Aggregation and drill-down to contributing records |
| Pivot | Subtotals, row expansion and cell drill-down |
| Activity | Activity filtering and completion through the provided handler |

Dashboard, invoices, reconciliation, POS, documents, discuss, planning, import, export, previews and customization remain covered by the 12 workflow checks.

## Visual and responsive evidence

Captured by `scripts/spectrum-v2-phase-06-capture.mjs` into `screenshots/spectrum-v2-phase-06-settings/`:

- 1440×900: Settings landing, General, Application Center, Field Service configuration, Equipment Rental configuration, application detail, Members, Invitations, Roles, Permissions, Security, profile
- 1920×1080, 1440×900, 1280×800, 1024×768, 768×1024, 390×844, 320×640: Settings landing
- 768×1024, 390×844, 320×640: Application Center
- 390×844: Members

Measured results from `measurements.json`:

| Check | Result |
| --- | --- |
| Screens audited | 23 |
| Navigation links audited | 444 |
| Horizontal overflow | 0 px at every width |
| Desktop settings rail / content | 184 px / 952 px at 1440; 184 px / 1432 px at 1920 |
| Configuration field width | 918 px at 1440 |
| Page heading | Space Grotesk, 30 px desktop, 26 px at ≤1024 |
| Controls below minimum | None among audited primary fields/actions after adjustments |
| Clipped elements | None at 320 px after mobile segmented wrapping |
| Render errors | None (console, page, HTTP) |

Human visual inspection was not available in this environment; presentation claims are limited to DOM geometry, computed styles, automated screenshots and error-free rendering. The screenshots should be reviewed by a human before external publication.

## Validation performed

- `npm run typecheck` — passed
- `npm test -- --run` — passed, 214 tests in 44 files (final clean run). An earlier cold run reported three worker-level failures that did not reproduce on the clean rerun.
- `npm run build` — passed; only the existing large-chunk advisory
- `npm run smoke:responsive` — passed, 9 viewports × 12 checks
- `npm run smoke:workflows` — passed, 12/12 workflows
- `node scripts/spectrum-v2-phase-06-capture.mjs` — passed, 23 screens, zero issues

## Known limitations

- All settings, installations, permissions, sessions and lifecycle operations are browser-local simulations. No backend persists or enforces them, and no real Odoo module is installed or configured.
- The app catalog is metadata-only; third-party apps are represented by adding validated metadata, not by uploading code.
- Invitations never send email. Tokens are demonstration values.
- Permission checks are presentation-level metadata. They do not protect data from a real API.
- Unsupported widgets can be displayed but not edited; the metadata and stored value are preserved.
- Engine table row actions are intentionally compact (30 px) on desktop; primary form controls and mobile targets meet the 36/44 px checks used by the capture audit.
- The existing production bundle still emits Vite's >500 kB chunk advisory.

## Preserved state

Commit `f88f224`, tag `spectrum-v2-phase-05-local`, earlier phase tags, RC.1/RC.2 tags and the RC.2 stash were left untouched. No push, publish or deploy was performed.
