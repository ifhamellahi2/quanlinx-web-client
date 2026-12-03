# Odoo Integration Guide (Future Phase)

This document tells the next agent how to connect QuanLinx Spectrum V2.0 to a **real, existing Odoo installation**.
It describes the intended architecture and a verification checklist. **No live integration exists in this
repository.** Every current provider is simulated; nothing here proves Odoo compatibility yet.

Read `AGENTS.md` first for repository rules.

---

## 1. Principle

The UI is complete and provider-driven. Integration means **implementing the existing typed provider contracts**
with an Odoo adapter and wiring it in composition — not changing screens.

```
UI components ──► QuanLinxProviders (src/providers/contracts.ts)
                    ├── auth / users / companies
                    ├── navigation / applications
                    ├── engine (EngineDataProvider)  ◄── models, fields, views, records, actions
                    ├── settings / administration
                    ├── specializedWorkspace (POS, Connect, notes, imports…)
                    ├── notifications / dashboard / search
                    └── mock provider  →  replaced by  →  Odoo adapter
```

Rules:

- Keep `src/providers/mock/mock-provider.ts` for demos/tests; add a parallel adapter (e.g.
  `src/providers/odoo/`) and choose it at composition time.
- Never call Odoo from components. All calls go through a provider method.
- Keep the frontend’s permission checks as presentation only. Odoo enforces real access rules.
- When a capability is absent (module missing, chatter disabled, no tracking), say so honestly and keep the
  unsupported/unavailable states that already exist.

---

## 2. Discovery checklist (run on the customer’s Odoo)

Do this before writing the adapter. Record answers in the integration log.

| Question | Why |
| --- | --- |
| Odoo edition + exact version (`ir.module.module` / `odoo.release.version`) | API/field differences |
| Hosting model (online.sh, on-prem, container), base URL, database name | Connection method, CORS, cookies |
| Installed modules: `base`, `web`, `contacts`, `mail`, `discuss`, `sale`, `purchase`, `account`, `stock`, `mrp`, `hr`, `documents`? | Feature gating and available models |
| Authentication policy: local users, OAuth/SSO, 2FA, API keys? | Login flow design |
| Session strategy: same-origin cookie vs. standalone frontend? | CORS/CSRF and whether a small same-origin proxy is required |
| Multi-company enabled? User’s allowed companies + default company | Company scoping for every query |
| Currency, timezone, language, date format | Formatting |
| `fields_get` for each required model (types, selections, relations, readonly, required, widgets?) | Field/widget mapping |
| Views for each model (`ir.ui.view`, `fields_view_get`/`get_views`) | List/form columns and layout intent |
| Is `mail.thread` implemented on the model (chatter)? | Connect / Record Pulse capability |
| Which fields have `tracking=True`? | Changes tab content (never invent history) |
| `mail.activity.type` records + `mail.activity` access | Activities |
| `ir.attachment` storage + access | Files tab / attachments |
| `discuss.channel` channels and memberships for the user | Connect conversation list |
| `res.users` names/avatars for participant identities | Human-readable identity |
| Access rights / record rules for the demo user | Capability gating and empty states |
| Is there an audit/history module (e.g. auditlog)? | Optional accountability beyond chatter |

Useful read-only probes (framework API; verify against the target version):

```python
# Odoo shell (run as admin, read-only)
self.env["ir.module.module"].search_read([("state","=","installed")], ["name"])
self.env["res.users"].browse(USER_ID).read(["name","company_ids","company_id"])
self.env["sale.order"].fields_get(["state","partner_id"], ["type","selection","relation","readonly"])
```

```http
POST /web/session/authenticate   {"jsonrpc":"2.0","params":{"db":"DB","login":"USER","password":"PASS"}}
POST /web/dataset/call_kw        {"jsonrpc":"2.0","params":{"model":"sale.order","method":"search_read","args":[[]],"kwargs":{"fields":["name"],"limit":20}}}
```

Do not hardcode hostnames/databases/credentials. Use build-time config (`VITE_…`) or a same-origin proxy.

---

## 3. Adapter plan

Suggested (not yet implemented) structure:

```
src/providers/odoo/
  client.ts          JSON-RPC transport, session cookie, error mapping
  auth.provider.ts   authenticate, restore, logout, capabilities
  users.provider.ts  current user + directory (res.users)
  company.provider.ts
  navigation.provider.ts   menus / applications / model routes (metadata-driven)
  engine.provider.ts       models, fields, views, records, actions (EngineDataProvider)
  settings.provider.ts     res.config.settings / ir.config_parameter mapping
  administration.provider.ts
  specialized.provider.ts  availability from modules/groups
  workspace.provider.ts    POS, Connect, notes, imports (business endpoints or honest unsupported)
  notifications.provider.ts (mail.activity / bus or polling; verify edition)
  index.ts           composes QuanLinxProviders
```

Composition hook: `src/app/AppProviders.tsx` currently imports `mockProvider`; select the Odoo adapter there (e.g.
`const provider = import.meta.env.VITE_DATA_SOURCE === "odoo" ? odooProvider : mockProvider`). Keep the mock default
so tests/demos are unaffected.

### Contract mapping

| QuanLinx contract | Odoo mapping (verify per version/module) |
| --- | --- |
| `AuthProvider` session | `/web/session/authenticate`, `/web/session/destroy`, session info |
| `UserProvider.getCurrentUser` | `res.users` (`name`, `email`, `avatar_128`, `tz`, `lang`) |
| `CompanyProvider.listCompanies` | `res.company` filtered by `company_ids`; currency/timezone join |
| `NavigationProvider` | `ir.ui.menu` + application/module metadata; keep app identity metadata-driven |
| `ApplicationCatalogProvider` | `ir.module.module` state/install/upgrade/uninstall (admin only) |
| `EngineDataProvider.getModel/list/get/create/update/duplicate/…` | `fields_get`, `get_views`, `search_read`, `read`, `create`, `write`, `copy`, `unlink` |
| Filters/paging/sorting | Odoo `domain`, `offset/limit`, `order`; map the existing `FilterGroup` model |
| Workflow/actions | `action_*` methods / `ir.actions.act_window`; kanban stages from state fields |
| `SettingsCatalogProvider` / `SettingsProvider` | `res.config.settings` fields, `ir.config_parameter`, module settings |
| `AdministrationProvider` | `res.users`, `res.groups`, `res.company` (read/write only where licensed/permitted) |
| `NotificationProvider` | `mail.activity` / `mail.message` inbox; polling unless a bus is verified |
| `SpecializedWorkspaceProvider` | See §5 (POS/barcode/manufacturing remain mock or module-specific) |
| `SearchProvider` | `name_search`/`search_read` per model + menu search; respect access rules |

### Field/widget mapping

Map Odoo field metadata to the existing `FieldDefinition` (`name`, `label`, `type`, `relation`, `selection`,
`readonly`, `required`, `precision`, `format`, `widget`) and the widget registry. Standard mappings:

- `char/text/html` → `char`/`text` (HTML must be sanitized or rendered as text; never inject raw HTML),
- `integer/float/monetary` → numeric widgets (`money` with currency from company),
- `date/datetime` → date widgets with the user’s timezone,
- `selection` → `selection` (labels from metadata),
- `many2one/one2many/many2many` → relation widgets (respect record rules; no fabricated labels),
- `binary` → attachment/file widget metadata only unless a storage endpoint is verified,
- `boolean` → checkbox/switch; `priority`, `statusbar`, `progress`, `tags`, `line-items` map to existing registered
  business widgets when the metadata supports them.

Unknown widgets must keep the current visible fallback (`Unsupported field or widget: …`) and preserve the raw value.

### View mapping

Convert Odoo list/form/kanban/calendar/graph/pivot/activity definitions into the existing `ViewDefinition` shapes.
Do not render Odoo’s XML directly; the universal renderers stay. Where Odoo declares a capability the frontend does
not support, surface it through the existing unsupported-state components instead of faking it.

---

## 4. Authentication and security

- Prefer a **same-origin reverse proxy** to Odoo so session cookies work without CORS gymnastics; otherwise verify
  CORS, `SameSite` and CSRF handling for the target deployment. This repository contains no proxy/backend.
- Never store credentials in `localStorage`. If the backend uses cookie sessions, the browser handles them; the
  frontend should only keep non-sensitive session metadata.
- Do not log request payloads containing personal data.
- Treat every `v-html`-like path as dangerous: the current code escapes text by default; keep it that way.
- Frontend gating (role/company/feature) is UX only. Test with restricted Odoo users to ensure the adapter surfaces
  access errors instead of fabricating data.
- Enforce HTTPS; set CSP/security headers at the hosting layer (owner/backend concern).
- Do not expose admin-only endpoints to non-admin UI paths; keep `AdminRoute` checks but rely on Odoo for authority.

---

## 5. Specialized workspaces (POS, barcode, manufacturing, reconciliation…)

These are intentionally simulated frontend experiences. On integration:

1. If the customer has the corresponding Odoo module, replace the mock operations with module calls where the
   workflow is genuinely supported (and verify against the installed edition).
2. If not, keep the mock/simulation labels or mark the interface unsupported via the existing availability checks —
   never pretend a real stock move, payment or manufacturing execution happened.
3. Connect and Record Pulse are the first communication integration targets:
   - `discuss.channel`, `mail.message` (messages vs internal notes by subtype), `mail.followers`,
     `mail.activity`, `ir.attachment`;
   - record references from `mail.message` model/res_id (replace the temporary typed/presentation convention);
   - identities from `res.users` (never display raw `user-*` mock ids);
   - audiences: record notes stay on the record; channel messages stay in the channel; unread state from Odoo;
   - tracking: only fields with `tracking=True`; never reconstruct history from current values.

---

## 6. Formatting and identity

Reuse `src/engine/format.ts` and `src/specialized/identity.ts`. Map Odoo’s date/time/timezone/currency preferences
into the existing formatting helpers. Resolve names from `res.users`, not technical ids. When no identity is
permitted, show the honest fallback rather than inventing a person.

---

## 7. Error handling and offline behaviour

- Map JSON-RPC errors (`AccessError`, `ValidationError`, `UserError`, `MissingError`) to the existing user-visible
  patterns: field validation, permission notice, retry state, unsupported state.
- Keep loading/empty/error states already implemented; do not add global spinners that hide errors.
- Decide explicitly what happens when the connection drops (read-only cache vs. error state); never silently show
  stale data as current.
- Timeouts and retries belong in the client layer, not in components.

---

## 8. Verification plan for the integration phase

1. **Contract tests** with recorded/typed fixtures for each provider method.
2. **Permission tests** as restricted users (salesperson, accountant, warehouse, admin) on the target instance.
3. **Capability matrix check**: for every row in `docs/spectrum-v2-frontend-capability-matrix.md`, mark
   supported / partial / unsupported against the real installation.
4. **Workflow parity**: run the 12 smoke workflows against the adapter where the backend semantics exist; otherwise
   mark them simulated explicitly.
5. **Responsive/visual checks** unchanged (they are UI-level): typecheck, unit tests, build, responsive smoke,
   workflow smoke, audit, evidence harness.
6. **Security review** of the chosen connection method (CORS, CSRF, cookies, CSP) with the owner.
7. **No claim of Odoo compatibility** until verified on the customer’s edition/revision/modules.

---

## 9. Out of scope / must stay honest

- No backend, database, or Odoo core changes in this repository.
- No invented endpoints: use the standard framework JSON-RPC/session APIs, verified on the target.
- No fabricated audit history, field tracking, chatter availability, permissions or business results.
- No native mobile app; the responsive web frontend is the product.
