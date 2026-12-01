# Spectrum V2 Phase 01 — Odoo readiness (research only)

No Odoo server, addon, RPC call, database, deploy configuration, or core Odoo file was created or modified in Phase 01. This document records the seam inventory, official findings, and a proposed direction for a later phase.

## Current seam inventory

`src/providers/contracts.ts` is the central typed boundary. The mock implementations are hardcoded in `src/app/AppProviders.tsx`; there is no runtime Demo/Live flag.

| Concern | Existing contract | Current source | V2 Phase 01 position |
| --- | --- | --- | --- |
| Session/auth | `AuthenticationProvider`, `SessionProvider` | `AuthSession`, mock credentials, local storage session | New shell states are presentation only |
| User/company | `UserProvider`, `CompanyProvider` | mock domain data | Company switching stays inside the account menu |
| Navigation/search | `NavigationProvider`, `SearchProvider`, `MenuProvider` | mock catalogs | Command palette groups are static specimens |
| Metadata | `ModelProvider`, `FieldProvider`, `ViewProvider`, `ActionProvider`, `RecordProvider` | `src/engine/contracts.ts`, `src/engine/metadata-schema.ts`, `src/engine/registries.ts`, `src/engine/views/UniversalViewRenderer.tsx` | No new field schema; V2 controls follow metadata |
| Permissions | `PermissionProvider`, `AdministrationProvider` | mock `ModelPermissions`, `src/administration/` | UI states do not imply server enforcement |
| Settings | `SettingsProvider`, `SettingsCatalogProvider` | `src/settings/contracts.ts`, `metadata.ts`, `dependencies.ts`, `state.ts`, `provider.ts` | Essential/Advanced/Technical tiers are presentation grouping only |
| Specialized apps | `SpecializedCatalogProvider`, `SpecializedWorkspaceProvider` | `src/specialized/` | Workflows A–L remain unchanged |

No `odoo/addons` tree, `__manifest__.py`, migration scripts, environment config, or rollback config exists in this repo.

## Official Odoo findings (branch 20.0)

Sources consulted:

- Odoo 20.0 source: <https://github.com/odoo/odoo/tree/20.0>
- Python requirements: <https://raw.githubusercontent.com/odoo/odoo/20.0/requirements.txt>
- Module manifests: <https://www.odoo.com/documentation/20.0/developer/reference/backend/module.html>
- ORM API: <https://www.odoo.com/documentation/20.0/developer/reference/backend/orm.html>
- Security in Odoo: <https://www.odoo.com/documentation/20.0/developer/reference/backend/security.html>
- External JSON-2 API: <https://www.odoo.com/documentation/20.0/developer/reference/external_api.html>
- Web session controller source: <https://raw.githubusercontent.com/odoo/odoo/20.0/addons/web/controllers/session.py>

### Runtime/platform

- The 20.0 `requirements.txt` states supported package versions are the Python 3 equivalents from Ubuntu 24.04 and Debian 12, with conditional pins for Python 3.11/3.12/3.13/3.14.
- Odoo modules are declared by `__manifest__.py`. Documented fields include `name`, `version`, `depends`, `data`, `demo`, `assets`, `external_dependencies`, `installable`, and `pre_init`/`post_init`/`uninstall` hooks. Default license is LGPL-3. `base` must be listed explicitly even though it is always installed.
- Odoo models are recordsets. Field definitions can carry `string`, `help`, `readonly`, `required`, `groups`, `company_dependent`, `digits`, and relational metadata. `fields_get()`-style discovery is the natural metadata seam.

### Security constraints

- Access rights use `ir.access` with CRUD operations per `res.groups`; accesses are additive across groups.
- A blank `group_id` creates a global restriction. Global rules intersect; group rules unify; global and group rules intersect with each other.
- Field-level `groups` remove restricted fields from requested views and `fields_get()`, and reading/writing them raises an access error.
- Any public method may be invoked through RPC with chosen parameters; record data and arguments cannot be trusted, and ACL is only checked during CRUD. Use private helpers and explicit group checks.
- Prefer ORM search over raw SQL; use `Domain` objects rather than concatenating user-controlled domains; use escaped/`Markup` content instead of `t-raw`.
- The external JSON-2 API is available only on Custom Odoo plans. It uses bearer API keys, `/json/2/<model>/<method>`, optional `X-Odoo-Database`, and standard ACL/record rules/field access. Keys are capped at three months and should be rotated; dedicated bot users are recommended for integrations.
- Session source confirms `/web/session/get_session_info` (`jsonrpc`, `auth='user'`) and `/web/session/authenticate` (`jsonrpc`, `auth="none"`).

## Proposed adapter direction (not implemented)

1. **Authentication:** implement an Odoo-backed `AuthenticationProvider` using session endpoints, with MFA/recovery and password recovery mapped through server-supported flows. Never grant admin from a public registration route.
2. **Session/company:** map `AuthSession.databaseId` to the Odoo database and `companyId` to the active company; enforce permissions server-side.
3. **Metadata:** adapt `fields_get()` and view definitions into `FieldDefinition`/`ViewDefinition`; translate Odoo widget names into the existing renderer registry. Respect `groups`, `readonly`, `required`, and relational metadata.
4. **Records/actions:** implement list/read/write through authorized model methods; do not expose arbitrary method execution as a generic UI action.
5. **Navigation/search:** derive authorized apps and command results from installed modules and permitted models; keep the command palette groups from Phase 01.
6. **Settings:** source organization/application settings from module metadata and `ir.config_parameter`; keep demo configuration out of live providers.
7. **Permissions:** derive UI affordances from ACL/record rules, but treat the server as authoritative.

## Packaging, install, and rollback plan (not executed)

- Place any future bridge in a separate addon tree (for example `addons/quanlinx_spectrum_bridge/`) with a minimal `__manifest__.py` depending on `base` and the modules it actually adapts. Do not modify core Odoo modules.
- Keep demo data only in `demo` manifest entries; live databases must not install demo fixtures.
- Declare any Python/binary dependencies in `external_dependencies`; keep the SPA build independent of the addon source.
- Install only into a staging database first: take a database backup, install/update the addon, verify ACL and field visibility, then promote. No install command was run in Phase 01.
- Rollback: restore the pre-install database snapshot, or uninstall the addon after verifying no dependent records remain; revoke/rotate any integration API keys used by the deployment.
- Store credentials outside the repository; use short-lived, rotatable API keys and dedicated integration users.

## Unresolved decisions

- Target Odoo plan/edition and deployment topology (on-premise, Odoo.sh, or Odoo Online).
- Interactive auth via browser session vs. service-to-service JSON-2 API keys.
- Exact mapping of Odoo menus, views, and widgets to the current engine registries.
- Multi-company behavior, database selection, and company switching semantics.
- Where API keys and integration user credentials are stored and rotated.
- Licensing for any QuanLinx-specific addon and whether Enterprise-only features are in scope.
- Compatibility target beyond branch 20.0.
