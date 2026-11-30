# Phase 05 — Field & Widget Library

Phase 05 extends the Phase 04 Universal View Engine with a metadata-driven field/widget library. A field's `widget` key selects a registered renderer; no view renderer or page needs to change when a new widget key is added. Everything remains frontend-only with synthetic, in-memory demonstration data.

## What is included

- **Extended contracts and strict metadata** (`src/engine/contracts.ts`, `src/engine/metadata-schema.ts`): field help/description, defaults, format, precision, currency, timezone, validation bounds/patterns, selection options, relationships, relationship filters, structured `context`, nested line-item fields, and mock permission/role conditions. Metadata is serialisable; functions, expressions and executable `eval` keys are rejected.
- **Widget registry** (`src/engine/registries.ts`, `src/engine/widgets/`): `FieldControl` resolves `field.widget` through `widgetRegistry`, keeps the Phase 04 `fieldRegistry` path for fields without a widget, and renders a visible fallback for unknown keys while keeping the raw value.
- **Standard and relation widgets**: text/number/date/choice/toggle variants; `many2one`, `many2many`, and reference widgets with searchable options, selected labels, clear/add/remove actions, and guarded navigation callbacks for opening or creating related records.
- **Business widgets**: status bars, priority/rating, progress, stock availability, monetary summaries, assignment, tags, avatar, approval status, and deadline states.
- **Transactional line items**: metadata columns, computed subtotals, add/edit/duplicate/remove, nested required/negative-value validation, and visible non-authoritative totals. Phase 04 one2many handling remains unchanged when no widget key is declared.
- **File/media widgets**: mock file selection and removal with static accept/size metadata; no upload or network transfer occurs.
- **Record communication widgets**: comments, notes, mentions, follow-up, activity history, and change history that mutate only local demonstration state and explicitly state that no message is sent.
- **Structured conditions and filters** (`src/engine/conditions.ts`): nested field/group conditions plus `context` conditions for role, company, feature, locale and language. Visibility and read-only behavior are UI conveniences, not authorization.
- **Formatting and localisation utilities** (`src/engine/format.ts`): PKR-primary money formatting, explicit precision, percentages, durations, units, Asia/Karachi-aware dates, relation/reference labels, date ranges, Urdu-ready labels, and CSV export from formatted display values. Raw record values are never rewritten by formatting.
- **Mock calculations and validation** (`src/engine/calculations.ts`, `src/engine/validation.ts`): metadata-driven line totals and shared field/nested-line validation used by forms, widgets, and the mock provider. Tax, discount, rounding and totals are demonstration-only; the future Odoo provider remains authoritative.
- **Demo model and lab integration**: `demo.widget-lab` is navigable at `/data/demo.widget-lab`; Component Lab has an appended **Field & Widget** tab showing standard, relation, business, file, activity, line-item, loading, read-only, and unsupported-widget specimens. Representative widget metadata is also present on contacts, products, leads, invoices, and activities.

## UX constraints honoured

- No new repository, duplicated page, or rewritten Phase 04 renderer; the lab section is appended so existing keyboard navigation and section order are preserved.
- Spectrum V1.0 tokens, responsive desktop/tablet/mobile layout, no default side drawer, no duplicate global search, and 44px mobile touch targets for lab controls are retained.
- Unknown widgets never throw or silently drop data: the fallback shows the key and the raw value. Frontend visibility is not treated as permission.
- Mock financial and tax figures are labelled as non-authoritative in the interface and documentation.

## Validation performed

- `npm run typecheck` — passed (strict TypeScript, no errors).
- `npm test` — 22 test files, 78 tests passed. Phase 04's 53 tests remain included. New coverage includes registry resolution, unsupported widgets, structured role/company conditions, PKR/precision/date formatting, relational search/select/clear/add/remove, nested line validation, order-line editing, mock totals, file validation, workflow/activity widgets, keyboard operation, loading/empty/disabled/error states, defaults, read-only/required states, and provider filters/defaults/validation.
- `npm run build` — production build succeeded. The only warnings are two Rollup comment annotations from Zod internals and one JavaScript chunk above Vite's 500 kB advisory threshold (`assets/index-DgWh2EfP.js`, 715.48 kB / gzip 215.93 kB). No build errors and no new dependencies.
- Browser smoke check — signed in with `demo@quanlinx.example`, opened the Component Lab **Field & Widget** tab and the `demo.widget-lab` form in edit mode at desktop (1440×900) and mobile (390×844) sizes; captured pages rendered without blocking errors (only the browser's default missing favicon request returned 404).

## Screenshots

Desktop and mobile captures are in `screenshots/phase-05-review-20261130/`:

| File | View |
| --- | --- |
| `01-desktop-component-lab-field-widget.png` | Component Lab Field & Widget specimens |
| `02-desktop-widget-catalogue-form.png` | Metadata-driven widget catalogue form |
| `03-desktop-unsupported-widget-fallback.png` | Unsupported `hologram` widget with raw value preserved |
| `04-mobile-component-lab-field-widget.png` | Mobile Field & Widget specimens |
| `05-mobile-widget-catalogue-form.png` | Mobile widget catalogue form |

## Known limitations and explicitly out of scope

- `hologram` is an intentional unsupported key used to prove safe fallback; unsupported widget types show their key and raw value rather than editing the value.
- Files, avatars, media, comments, mentions, activities and change history are synthetic local state only; no upload, email, notification or network delivery occurs.
- Mock permissions are metadata demonstrations; real authorization remains a backend responsibility.
- PKR is the primary display currency and other currencies are metadata-driven only; no live FX or tax authority is consulted, and production business rules remain in the future Odoo provider.
- No Odoo integration, backend service, database provisioning, SaaS infrastructure, or production business engine was added.
