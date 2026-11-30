# Changelog

All notable changes to the QuanLinx Web Client are documented here. This project is frontend-only; no backend, Odoo, hosting or deployment changes are included.

## [1.0.0-rc.2] — 2026-11-30

Visual refinement checkpoint after Phase 12. Provider contracts, Universal View Engine, Field & Widget Library, Application Center, Settings Center, Administration Center, specialized interfaces, authentication, mock persistence, workflows, lazy loading and all 190 tests are preserved.

### Changed

- Raised the working type scale to 26–30 px page titles, 16–18 px section headings, 15–16 px card headings, 13 px interface text and 11–12 px support text without changing Spectrum V1.0 tokens.
- Refined shell, auth, dashboard, list/form, Application Center and Settings Center typography, spacing, numeric alignment and status presentation.
- Grouped specialized workspace links under their matching business applications; Component Lab navigation is development-only while its route and tests remain available.
- Used each application's functional accent for its icon and corrected five catalog accent values.
- Made scope labels, settings context and category reset prompts human-readable.

### Fixed

- Removed the 320 px Settings Center horizontal overflow caused by fixed-width file inputs.
- Added topbar-aware scroll offsets and lifted mobile form actions above bottom navigation.
- Removed duplicate mobile profile controls and the redundant authenticated-session dashboard footnote.

### Validation

- `npm run typecheck`, `npm test -- --run` (42 files / 190 tests), `npm run build`, `npm run smoke:responsive` (9 viewports × 7 checks) and `npm run smoke:workflows` (12/12 A–L) passed.
- Matching before/after screenshots and computed metrics are in `screenshots/phase-12-before-20261130/` and `screenshots/phase-12-after-20261130/`; see `docs/phase-12-visual-refinement.md`. Human visual approval and formal WCAG 2.2 AA conformance are still outstanding.

## [1.0.0-rc.1] — 2026-11-30

Frontend release candidate after Phase 11 final QA.

### Fixed

- Re-validate stored sessions on restore against user status and company membership.
- Keep the active mock session in sync with workspace company switching and invalidate cached queries.
- Route export and document-preview pages through the shared engine provider; export now uses engine model IDs.
- Neutralize formula-like values in every CSV write path.
- Guard recent-value reads in relation widgets against malformed browser storage.
- Darken muted text and semantic badge inks, add variable-font stacks and a visible focus outline.
- Remove resting shadows, add a skip link and `main#main-content`, and use stable IDs for Checkbox/Toggle.
- Harden responsive smoke checks against false passes and ignored browser errors.

### Changed

- Lazy-load `EngineModelPage`, its CSS and `AdministrationEngineProvider`; main JS shrank 13.7% raw / 12.1% gzip and main CSS 23.9% raw / 19.3% gzip.
- Cache `Intl` formatters used in large tables.
- Added `npm run smoke:workflows` with 12 repeatable business-workflow checks A–L.
- Documented audits, performance, accessibility, integration readiness and known limitations under `docs/`.

### Added

- Three regression tests: inactive-user session restore, company-switch session sync and formula-safe engine CSV.
- 16 representative Phase 11 screenshots under `screenshots/phase-11-review-20261130/`.

## [0.1.0] — Phases 01–10

Initial frontend foundation: responsive shell, component lab, contacts, mock authentication, business dashboard, universal view engine, field/widget library, application center, settings center, administration center, eleven specialized workspaces and the mobile/tablet experience. All phases used synthetic data and browser-local mock providers.
