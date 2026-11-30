# Phase 07 — Settings Center and Universal Settings Engine

Phase 07 replaces the temporary Phase 06 configuration previews with one metadata-driven Settings Center. It remains strictly frontend-only: all values are synthetic, stored in browser localStorage, and never sent to Odoo, a backend, an email service, or a security system.

## Scope delivered

- **Validated settings metadata** (`src/settings/contracts.ts`, `schema.ts`, `metadata.ts`): Zod-validated categories, sections, groups, fields, scopes, defaults, options, validation rules, conditions, dependencies, conflicts, warnings, advanced groups, actions and required roles. Unknown or executable metadata is rejected; unsupported types get a visible fallback.
- **Structured dependency engine** (`dependencies.ts`): reuses the existing `evaluateCondition` evaluator for visibility, editability and required-when rules; reports missing features/apps and conflicting switches without dropping stored values.
- **Scoped mock persistence** (`state.ts`, `provider.ts`): one versioned snapshot (`quanlinx.settings.v1`) with composite keys for installation, company, user and application namespaces. Company/user/application values cannot overwrite each other; malformed or wrong-version storage falls back to an empty in-memory snapshot.
- **Shared renderer** (`SettingsField.tsx`, `SettingsCenterPage.tsx`): uses the existing `FieldControl` registry for boolean, text, long text, number, money, percentage, select, multiselect, relation, radio, date, time, file/image, read-only and unsupported controls. Compact secondary category navigation, scope badges, dirty indicators, Save/Discard, reset confirmation, save-failure simulation, and grouped validation messages are included.
- **Unsaved protection** (`SettingsDraftContext.tsx`): browser unload warning plus guarded settings links, company switching and sign-out in the shell.
- **Integration**: `/settings` and `/settings/:categoryId` routes; `/apps/:applicationId/configure` now renders the same Settings Center for the matching application; global search has a `Settings` category; shell navigation exposes settings categories by role; dashboard metrics react to saved feature switches (warehouses, batches, work orders, discounts and widget preferences). The existing `AppSettings` provider now reads persisted regional values.

## States covered

Loading skeletons, empty categories, restricted access, unavailable/uninstalled settings, missing prerequisites, dependency conflicts, unsaved changes, invalid values, saving, success, simulated failure with retry, reset confirmation and unsupported metadata fallbacks.

## Boundaries and limitations

- Security, notification and email controls are **concepts**; no policy is enforced and no message is sent. Future-only items are labeled as concepts in their descriptions and warnings.
- PKR remains the only authoritative display currency; other currency options are illustrative.
- Application-specific settings are namespaced by `applicationId` in the same versioned snapshot; this is mock isolation, not real module configuration.
- The file/image controls store only chosen file names in this browser; no upload or image processing occurs.
- Settings metadata is currently bundled with the mock provider. The page itself is lazy-loaded and the provider contract (`settingsCenter`) allows a future Odoo provider to replace metadata/storage without changing the renderer.
- No new dependency was added, and no unrelated application-wide optimization was attempted.

## Validation and captures

- `npm run typecheck` — passed (strict TypeScript, no errors).
- `npm test` — 30 test files, 130 tests passed, including all Phase 04/05/06 tests. New coverage validates the settings schema, structured conditions, dependency/conflict handling, scope isolation, role permissions, simulated failure/retry/reset, malformed storage recovery, renderer states, and the preserved application configure route.
- `npm run build` — production build succeeded. The only warnings are the two pre-existing Rollup comment annotations from Zod internals and the Vite advisory for the main chunk above 500 kB. Final primary assets: `assets/index-Bm49gTaq.js` 829.79 kB / gzip 248.33 kB, `assets/index-DH-5bGap.css` 112.76 kB / gzip 20.69 kB, and the lazy `assets/SettingsCenterPage-D-mr99fS.js` 11.51 kB / gzip 4.02 kB. No new dependency was added.
- Browser smoke check — production preview at `http://127.0.0.1:4173/`, signed in with `demo@quanlinx.example`, opened `/settings`, `/settings/application.sales`, `/settings/application.inventory`, and `/apps/sales/configure`. Zero page errors; mobile `scrollWidth === 390` at a 390px viewport on the checked settings routes.

Desktop and mobile captures are in `screenshots/phase-07-review-20261130/`:

| File | View |
| --- | --- |
| `01-desktop-settings-center.png` | Desktop Settings Center at 1440px |
| `02-desktop-application-settings.png` | Desktop Sales application settings |
| `03-mobile-settings-center.png` | Mobile Settings Center at 390px |
| `04-mobile-application-settings.png` | Mobile Inventory application settings |
