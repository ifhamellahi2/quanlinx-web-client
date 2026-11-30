# Phase 08 — Administration Center

Phase 08 adds one metadata-driven Administration Center for customer-managed people and access concepts. It is strictly frontend-only: users, companies, organization units, roles, groups, rights, record rules, invitations, sessions and audit events are synthetic records in browser-local storage. Nothing here provisions a database or Odoo account, sends email, stores a real password, or enforces authorization.

## Scope delivered

- **Validated administration metadata** (`src/administration/contracts.ts`, `schema.ts`, `metadata.ts`): typed snapshot contracts and Zod validation for navigation, users, invitations, companies, branches/departments/business units/warehouses, roles, groups, permission definitions and grants, structured record rules, sessions and audit events. Unknown/outdated metadata and malformed structured conditions are rejected or safely defaulted.
- **One provider bundle** (`state.ts`, `access.ts`, `provider.ts`, `AdministrationEngineProvider.tsx`): a versioned snapshot (`quanlinx.administration.v1`) behind the existing `providers.administration` contract. Mutations are cloned, validated and audited; malformed or wrong-version storage falls back to the seed snapshot. Reset removes the snapshot and rebuilds seed data.
- **Screens and flows** (`AdministrationPage.tsx`, `PermissionMatrixPage.tsx`, `SecurityPage.tsx`): Users, Invitations, Companies, Organizational structure, Roles and groups, Access permissions, Security, Active sessions and Audit log. The shared Universal View Engine renders admin lists and forms via a model override; the permission matrix and security summary use the same Spectrum UI primitives. User flows include create/edit, invite/resend/cancel, activate/deactivate/archive/restore, reset-password interaction, roles/groups, company access, default company and preferences. Company flows include create/edit, parent, status, registration, tax, address, contact, currency, regional fields and allowed users. Roles/groups support create/edit/duplicate/archive/restore and inheritance. Lists provide status tabs, filters, sorting, grouping, pagination, preview and guarded row actions.
- **Permission matrix** (`metadata.ts`, `access.ts`, `PermissionMatrixPage.tsx`): 26 definitions across applications, models/read/create/write/delete, business actions, reports and administration. The matrix shows direct, inherited, default, unavailable and feature-dependent sources plus an effective-access preview by user and company. Deny beats allow, direct beats inherited, and inactive users or unauthorized companies make every permission unavailable. `providers.permissions.getPermissions()` now derives Universal View model permissions from the same effective-permission result instead of a separate hard-coded list.
- **Record rules**: seven structured concepts — Own, Assigned, Department, Company, Allowed companies, All authorized and a structured conditional filter. Conditions use the existing `evaluateCondition` evaluator; there are no executable functions or strings. Rules are demonstration metadata only and are explicitly labeled as requiring future backend enforcement.
- **Multi-company**: allowed companies and a default company are validated on every user/invitation mutation; the active company switcher in the shell is restricted by the current user's allowed companies and invalidates workspace queries. `listUsers`, `listInvitations`, sessions, audit filtering and company-aware permission previews honor the selected company. Company archiving preserves children and related records.
- **Permission-aware workspace** (`mock-provider.ts`, `App.tsx`, `AppShell.tsx`, `WorkspaceProvider.tsx`): admin navigation and global-search results are injected only for `Workspace administrator`; an admin-only route guard covers `/admin/*` because authentication and authorization are separate concerns. The Administration category joins the shell's single command palette and category order. Standard member, accountant, salesperson and warehouse demos continue to receive the existing non-admin navigation and model permissions.
- **Safeguards**: last-active-admin protection, self-deactivation blocking, invalid company/default-company rejection, circular group and organization-unit detection, parent-company archive protection, confirmation for deactivation/archive/cancellation/session revocation/bulk changes, and non-destructive status changes that preserve related records and audit history.
- **Security and audit**: the Security screen shows two-factor/recovery/reset/login-notification metadata and mock sign-in history. Sessions can be terminated except the current demonstration session. Audit events carry timestamp, actor, action, resource, company, result, summary and before/after values; they are read-only, labeled simulated, and generated from browser-local operations. No secret value is logged or stored.
- **Integration and performance**: admin routes are lazy-loaded at `/admin/*`; the Settings Center remains lazy. Existing Radix dialogs, TanStack Query, Zod, FieldControl, Universal views, the Settings layout and existing UI primitives are reused. No dependency was added and no app-wide rewrite was attempted.
- **Responsive behavior**: shared list/filter/form layouts become stacked records at narrow widths, tabs remain reachable, complex forms use the existing full-screen pattern, and controls keep the established 44px touch targets.

## Screenshots and smoke check

Production preview was served at `http://127.0.0.1:4173/`. Playwright signed in as `samira@quanlinx.example` with `SpectrumDemo!24` and verification code `246810`, then opened desktop (1440×960) and mobile (390×844) admin routes. No page errors were emitted, and `document.documentElement.scrollWidth` matched the viewport width on every checked route.

Captures are in `screenshots/phase-08-review-20261130/`:

| File | View |
| --- | --- |
| `01-desktop-admin-users.png` | Desktop Users list with status tabs and simulation banner |
| `02-desktop-permission-matrix.png` | Desktop permission matrix and effective-access preview |
| `03-desktop-security.png` | Desktop security posture and sign-in history |
| `04-mobile-admin-users.png` | Mobile Users list at 390px |
| `05-mobile-permission-matrix.png` | Mobile permission matrix at 390px |

These images were captured and checked programmatically; no visual inspection by a human or vision-enabled step was performed in this session.

## Validation

- `npm run typecheck` — passed with strict TypeScript and no errors.
- `npm test -- --run` — 35 test files and 160 tests passed. Phase 08 coverage includes metadata/schema validation, inheritance, cycle and company checks, record-rule evaluation, permission sources, user/invitation/session/role/group lifecycles, safeguards, audit generation, persistence recovery/reset, Universal Engine adapters, status tabs and the permission matrix. Phase 02/04/05/06/07 regression tests remain green.
- `npm run build` — production build succeeded. Warnings are the two pre-existing Zod Rollup comment annotations and the existing Vite advisory for the main chunk above 500 kB. Final assets: `assets/index-CtCMElNb.js` 919.05 kB / gzip 268.86 kB, `assets/index-DH-5bGap.css` 112.76 kB / gzip 20.69 kB, `assets/administration-DA03tLmg.css` 3.65 kB / gzip 0.99 kB, and lazy `assets/AdministrationPage-BbZQRTV8.js` 8.21 kB / gzip 2.87 kB, `assets/PermissionMatrixPage-C6Z3ZgkZ.js` 4.98 kB / gzip 1.65 kB, `assets/SecurityPage-Bk1_saDL.js` 4.37 kB / gzip 1.49 kB. `assets/SettingsCenterPage-BUdllg31.js` remains 11.51 kB / gzip 4.02 kB. No new dependency was added.

## Reset and limitations

To reset this phase's browser-local data, remove the `quanlinx.administration.v1` localStorage key or run the Administration reset action; the seed snapshot is then restored. Refreshing the page preserves saved mock changes; closing or clearing browser storage does not.

- No user is created in an identity provider; invitations are previewable demo tokens and no email is sent.
- Password reset only records a flag; there is no password value, hashing, or delivery.
- Two-factor, recovery and session states are metadata. Terminating a mock session does not sign out a real browser session.
- Audit events are simulated and intentionally mutable only through the mock provider; a future implementation must make them append-only and server-authoritative.
- Permission grants affect the demonstrated UI and model permissions only. Record rules are displayed and evaluated for the demo but never enforced against a backend.
- PKR remains the only authoritative display currency; other regional fields are illustrative.
- No Odoo integration, database provisioning, hosting, subscription, SaaS account, real authorization, or permission enforcement is implemented.
