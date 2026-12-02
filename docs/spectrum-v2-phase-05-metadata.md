# Spectrum V2 Phase 05 - Metadata-driven business records

Status: **complete for review**. Frontend-only. No backend, database, accounting or inventory engine, live Odoo integration, or demo-specific hardcoding was added. Phases 01-04 keep their behavior; Phase 05 work is uncommitted until the local checkpoint.

## Scope honored

- Every application, menu, submenu, model, field, view, action, and settings destination in this pass comes from metadata. The synthetic Field Service app is metadata + seed records, not a hand-built screen.
- New installed apps appear in the sidebar through the same `addModelNavigation` path used by existing apps. Model destinations declared in metadata suppress duplicate generic "Records" entries; undeclared models still fall back to the generic group.
- New standard views (list, kanban, calendar, graph, pivot, form) are rendered by the existing universal renderers. No specialized renderer was added for a standard view type.
- Specialized interfaces keep an explicit registry. Unknown `layoutType` values are accepted by schema/contracts, preserved at their route, and rendered through `UnsupportedInterfacePage` instead of being dropped.
- The synthetic demo can be deleted without touching engine code; it exists only in `src/engine/demo-catalog.ts`, `src/applications/catalog.ts`, and `src/applications/workspace-seed.ts`.

## Demonstration metadata

| Piece | Value |
| --- | --- |
| App | `field-service` - Field Service, installed for `company-1` |
| Models | `field.service.job` (Service job), `field.service.visit` (Service visit) |
| Standard views | list + form for both models; kanban and calendar extra views on Service job |
| Fields | standard (`name`, `site`, `scheduled_date`, `sla_hours`, money), selection/status, text, relational `customer`, `technician`, and `job` |
| Actions | `field.job.start` transition with confirmation, declared on the model |
| Menus | Field Service app with Service jobs / Service visits metadata destinations |
| Settings | `/apps/field-service/configure`, shared Settings Center, app-specific concepts |
| Specialized | `dispatch-board` registered at `/work/dispatch-board` with no renderer in this build |
| Records | jobs at `/data/field.service.job`, visits at `/data/field.service.visit` |

The app was seeded only for `company-1`. Other companies continue to show it as available, not installed.

## Capability matrix

### Supported

| Capability | Where it is proven |
| --- | --- |
| Application installation state drives sidebar and Application Center visibility | Field Service appears for `company-1` without a code change to navigation |
| Menus and submenus from metadata | Field Service app menu and its model destinations |
| New model registration and `/data/:modelId` route | Service job and Service visit |
| Standard list view with search, sort, filters, pagination, row actions | `/data/field.service.job` |
| Standard form view with relational fields and readonly/computed values | `/data/field.service.job/fs-job-1` |
| Standard kanban and calendar extra views | Service job "Dispatch board" and "Schedule" view switcher |
| Standard and relational field types | `customer`, `technician`, `job`, money, date, integer, selection, text |
| Model actions with conditions and confirmation | `field.job.start` on Service job |
| App-specific settings inside the shared Settings Center | `/apps/field-service/configure` |
| Unknown specialized layout metadata is preserved | `/work/dispatch-board` fallback page |
| Unknown layout keys pass source schema validation | `src/specialized/schema.test.ts`, `src/specialized/contracts.ts` |

### Partial

| Capability | Limit |
| --- | --- |
| Graph and pivot views on new models | Supported by the universal renderer, but Field Service only seeds list/form/kanban/calendar. Existing sales views still cover graph/pivot. |
| Specialized interface registry | Requires a renderer entry to become interactive; registration alone only guarantees preservation and a documented fallback. |
| Settings mapping | Apps use the shared category/field model. An app-specific settings page is a metadata concept preview, not a backend configuration engine. |
| Permissions | Model read/write and catalog role gating are enforced in the mock provider; there is no live policy server. |

### Unsupported, explicitly preserved

| Capability | Behavior |
| --- | --- |
| Specialized layout with no renderer | `UnsupportedInterfacePage` shows interface id, layout type, application, route, loading behavior, fallback, declared actions, data requirements, and device layouts. It also links back to the generated records. |
| Device layouts not declared by a definition | The fallback lists only what metadata declares; it does not invent tablet/mobile support. |
| Backend execution of declared actions | Actions are metadata declarations. Only the mock handler registered in this build runs. |

## Navigation fallback

`src/engine/navigation.ts`

1. Installed + enabled apps are read from the provider.
2. Readable models are grouped by `applicationId`.
3. Paths already declared as `/data/:modelId` in metadata are collected, including children.
4. Only undeclared models are added under a generic "Records" group.
5. If the app has no metadata navigation yet, it is appended with its models directly.

This is why Field Service shows named destinations while an app added with no menu metadata still gets a usable "Records" entry.

## Unknown specialized metadata

`src/specialized/SpecializedRoute.tsx` looks up the declared `layoutType` in the renderer registry. A missing renderer does not 404 and does not discard the definition. `UnsupportedInterfacePage` is the visible contract that the metadata survived:

- interface identity, application, route, loading behavior, fallback
- all declared actions
- all data requirements
- all device layouts
- links to generated service records and the Application Center

The schema accepts unknown layout-type strings, so future metadata can be registered before its renderer ships.

## Evidence

Screenshots: `screenshots/spectrum-v2-phase-05/after/`

| Shot | Proves |
| --- | --- |
| `1440x900-field-service-list.png` | New model list view from metadata, including relational columns |
| `1440x900-field-service-form.png` | New model form view, relational fields, action |
| `1440x900-dispatch-board-unsupported.png` | Unknown specialized layout preserved with its full definition |
| `1440x900-dynamic-sidebar.png` | Field Service menus in the sidebar from metadata |
| `1440x900-app-center.png` | Field Service in the installed catalog |
| `1440x900-settings-field-service.png` | App-specific settings in the shared Settings Center |
| `390x844-mobile-field-service-list.png` | New model list at mobile width |

`npm run capture:phase-05` regenerates all 17 after shots and `metrics.json` (horizontal overflow, clipped elements, panel padding, control heights, chart accuracy). The last run reported **17 screenshots, 0 issues**.

## Tests

- `src/engine/navigation.test.ts` - metadata destinations suppress duplicate generic Records entries; undeclared models still fall back.
- `src/specialized/SpecializedRoute.test.tsx` - unknown layout renders the preserved-metadata fallback.
- `src/specialized/schema.test.ts` / `src/applications/schema.test.ts` - unknown layout keys and new app metadata pass validation.
- `src/pages/ApplicationCenterPage.test.tsx` / catalog tests - counts derive from catalog length instead of hardcoded demo counts.

## Verification

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass |
| `npm test -- --run` | Pass - 44 files, 206 tests |
| `npm run build` | Pass (existing Vite chunk-size warning only) |
| `npm run smoke:responsive` | Pass - 9 viewports, 12 checks each, no page/console/HTTP errors |
| `npm run smoke:workflows` | Pass - 12/12 workflows A-L |
| `npm run capture:phase-05` | Pass - 17 screenshots, 0 issues |

## Remaining limitations

- Human visual sign-off is not available in this environment. Presentation is verified by Chromium screenshots plus DOM measurement, not by a designer.
- The fallback page is deliberately read-only. A renderer-later workflow (retry, capability negotiation) is not built because no requirement asked for it.
- No live Odoo metadata sync exists. The metadata shapes are Odoo-shaped so a future adapter can map them, but no XML/JSON-RPC call is made.
- The synthetic app is seed data. Deleting it from the seed lists removes it cleanly; there is no uninstall migration path because there is no persistence layer.
