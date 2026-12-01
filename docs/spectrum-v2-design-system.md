# Spectrum V2 Phase 01 — Design system

Status: **isolated review only**. These foundations are not applied to production screens.

## Review route and files

- Route: `/dev/spectrum-v2` (inside `ProtectedRoute`, lazy-loaded).
- Discovery: existing Component Lab has a `Spectrum V2 review` link.
- Page: `src/pages/SpectrumV2Page.tsx`.
- Scoped styles: `src/spectrum/v2.css`. The stylesheet is imported only by the V2 page and builds into its own `SpectrumV2Page-*.css` chunk.
- Unit checks: `src/pages/SpectrumV2Page.test.tsx`.
- Capture harness: `scripts/spectrum-v2-capture.mjs`.

The only global-scope rule is `body:has(.spectrum-v2) { min-width: 0; }`, used so the 320 px review viewport is not forced to the existing V1 `min-width: 360px`. No production token, component, or layout rule is overridden.

## Foundations

### Color

All V2 tokens are defined under `:root:has(.spectrum-v2)` and used only by `.spectrum-v2` descendants.

| Role | Token | Value |
| --- | --- | --- |
| Canvas | `--v2-canvas` | `#F5F3EF` |
| Paper | `--v2-paper` | `#FFFEFA` |
| Sidebar | `--v2-sidebar` | `#F0EEEA` |
| Border | `--v2-border` | `#E7E4DE` |
| Text | `--v2-text` | `#292923` |
| Secondary | `--v2-secondary` | `#77766F` |
| Primary action | `--v2-action` | `#30352F` |
| Iris / tint | `--v2-iris` / `--v2-iris-tint` | `#8D73C2` / `#EEE7F7` |
| Sky / tint | `--v2-sky` / `--v2-sky-tint` | `#7098C5` / `#E6EDF6` |
| Sage / tint | `--v2-sage` / `--v2-sage-tint` | `#6E9B80` / `#E5EEE5` |
| Amber / tint | `--v2-amber` / `--v2-amber-tint` | `#C99556` / `#F6EBD9` |
| Rose / tint | `--v2-rose` / `--v2-rose-tint` | `#C88C95` / `#F5E6E8` |
| Success | `--v2-success` | `#3E7653` |
| Warning | `--v2-warning` | `#926422` |
| Danger | `--v2-danger` | `#A74740` |
| Information | `--v2-information` | `#4C7097` |
| Neutral | `--v2-neutral` | `#77766F` |

Accents and tints categorize only. Meaning is carried by text and shape, never by color alone.

### Typography

Fonts are already loaded globally by `src/main.tsx` through `@fontsource-variable/inter` and `@fontsource-variable/space-grotesk`; the V2 page reuses those families.

| Use | Family | Size / line height |
| --- | --- | --- |
| Display / H1 | Space Grotesk Variable | 28 / 36 px |
| Section / H2 | Space Grotesk Variable | 18 / 26 px |
| Body | Inter Variable | 16 / 24 px |
| UI text | Inter Variable | 14 / 20 px |
| Compact | Inter Variable | 13 / 18 px |
| Metadata | Inter Variable | 12 / 16 px |

Computed values were checked in Chromium: H1 resolves to `"Space Grotesk Variable", "Space Grotesk", sans-serif` at `28px / 36px`, and the page body to `"Inter Variable", Inter, sans-serif` at `14px / 20px`. Amounts, counts, quantities, and identifiers use `font-variant-numeric: tabular-nums`.

### Icons

- Single library: `@hugeicons/core-free-icons` through the existing `Icon` wrapper.
- Primary size: 20 px; smaller chevrons/affordances only where they support a 36 px row.
- Monochrome charcoal or muted; no colored icon containers, decorative circles, or emoji-as-icon.
- No icons added to headings that do not need them.
- No logo was invented. The collapsed sidebar preview shows `QL` derived from the existing text brand; expanded branding stays text-only.

### Spacing, radius, and dimensions

Allowed spacing steps: **4, 8, 12, 16, 24, 32, 40, 48 px**.
Radii: **4 px** badges/markers, **6 px** controls, **8 px** surfaces, **12 px** phone container.

| Element | Desktop target | Measured | Mobile target | Measured |
| --- | --- | --- | --- | --- |
| Header | 56 px | 56 px | 56 px | 56 px |
| Search trigger | 200 × 34 px | 200 × 34 px | 44 × 44 px activation | 44 × 44 px |
| Sidebar | 240 / 64 px | 240 / 64 px | stacked composition | no horizontal overflow |
| Nav row | 36 px | 36 px | ≥ 44 px | 44 px |
| Button | 36 px | 36 px | ≥ 44 px | 44 px |
| Input / select | 36–40 px | 38 px | ≥ 44 px | 44 px |
| Table row | 56 / 40 px | 56 / 40 px | horizontal scroll container | 0 page overflow |
| Workspace padding | 24 px | 24 px | 16 px | 16 px |

## Component inventory

Each prototype includes default, hover, focus, selected, disabled, loading, error, empty, and access-denied states where applicable.

- **Actions:** primary, secondary, ghost, destructive, icon button, tooltip, disabled, loading.
- **Inputs:** text, password, number, select, native combobox, checkbox, radio, toggle, file, textarea, hint, error, disabled, hover, focus.
- **Navigation:** sidebar rows, nested rows, collapsed rows, tabs, settings rows, mobile bottom navigation.
- **Feedback:** status indicators, toast success/error, dialog, dropdown/action menu, account menu, tooltip, skeleton, empty state, error state, access denied.
- **Data:** comfortable table, compact table, right-aligned tabular numerics, record rows.
- **Compositions:** expanded/collapsed shell, command palette, mobile shell, settings destination, auth-state catalog.

## Shell target shown in the lab

- Sidebar: text branding, Dashboard/Overview, installed authorized apps, expandable menus, bottom account control.
- Header: compact search with `Ctrl/Cmd+K` affordance and a standalone icon; no top company selector.
- Account menu: My profile, Personal preferences, Switch workspace (with current workspace as secondary information), Settings, Sign out.
- No standalone Settings or Application Center entry in the shell, and no dev/demo controls.

Workspace/company switching is represented only inside **Switch workspace**.

## Command palette

The lab shows the Linear-inspired grouping pattern: Applications, Records, Settings, Actions & reports. Results are mock specimens only; they do not call `SearchProvider`.

## Settings target shown in the lab

Settings is reached from the account menu. The model has:

- **Organization:** General, Companies, Users and access, Invitations, Roles and permissions, Security, Audit history.
- **Applications:** Application Center and an Apps folder listing every installed app.
- **Disclosure tiers:** Essential, Advanced, Technical.

Categories, fields, ordering, dependencies, required roles, and tier assignment remain provider metadata. Phase 01 changes presentation only.

## Access-state preparation

The lab catalogs sign in, create account, sign out, invitations, activation, password recovery, password reset, MFA, recovery codes, session expiration, access denied, and route protection. No public registration grants administrator privileges. Authentication behavior remains in the existing `AuthenticationProvider` seam.

## Verification

```powershell
npm run build
node scripts/spectrum-v2-capture.mjs
```

The harness captures 14 screenshots at 1440×900, 1280×800, 768×1024, 390×844, and 320×640, with `deviceScaleFactor: 1`. It fails on page errors, HTTP errors, horizontal overflow, missing fonts, clipped elements, or contrast below 4.5:1 for the checked pairs. Results are in `screenshots/spectrum-v2-phase-01/metrics.json`.
