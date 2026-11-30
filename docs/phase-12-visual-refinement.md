# Phase 12 — Spectrum Visual Refinement and Product Polish

This phase refines the existing QuanLinx frontend's visual presentation only. It preserves the Phase 11 architecture, provider contracts, Universal View Engine, Field & Widget Library, Application Center, Settings Center, Administration Center, specialized interfaces, authentication, mock persistence, workflows, lazy loading and all existing tests. It adds no new business application, provider implementation, route, storage contract, backend, Odoo integration or deployment work.

Baseline: commit `268259d`, local tag `v1.0.0-rc.1`, package version `1.0.0-rc.1`.

## Scope delivered

### Shared and global styling

- Raised the working type scale without changing Spectrum V1.0 tokens: page titles 26–30 px, section headings 16–18 px, card headings 15–16 px, interface text 13 px and support text 11–12 px.
- Replaced excessive uppercase micro-labels with sentence-case labels; reduced letter-spacing on metadata; kept tabular numerals for money, counts and chart ticks.
- Increased button, field, label, input, select, menu, badge and table sizes to readable interface values.
- Added `--topbar-height`, `html { scroll-padding-top }` and `#main-content { scroll-margin-top }` so in-page navigation and scroll targets land below the sticky topbar.
- Constrained file inputs to their container and lifted mobile form actions above the bottom navigation.

### Shell, navigation and authentication

- Component Lab navigation is now available in development builds only; the `/dev/component-lab` route and its tests remain intact.
- Specialized workspace links now sit under their matching business applications in metadata navigation instead of a separate generic top-level group.
- Removed duplicate profile controls from the mobile “More” menu; the desktop profile menu is unchanged.
- Refined auth introduction, card heading and demonstration-note typography. “WEB CLIENT” is now sentence-case “Web client” in both auth and shell.

### Dashboard

- Added semantic trend tones instead of colouring every increase as positive; decreases in expenses, payables, receivables and inventory now read as favourable.
- Added axis labels, compact tick values and a dotted revenue line; retained the existing `Revenue graph` accessible label.
- Enlarged metric, panel, transaction and activity typography and aligned numeric values.
- Removed the redundant `Authenticated demo session` footnote while preserving `N dashboard widgets available`.

### Universal View Engine, Contacts and forms

- List and Contacts statuses now use a dot plus text instead of badge-only colour coding.
- Refined sort affordance, filter controls, table text, mobile card labels, kanban amounts and line-item inputs.
- Added wide-form detection so metadata forms use a wider max-width, while the shared engine form remains the single renderer.
- Added scroll offsets and a higher column-menu stacking level to prevent sticky-header overlap.

### Application Center

- `AppIcon` now uses the application's functional `accent` instead of the glyph name, so icon colour matches card and navigation identity.
- Corrected catalog accents for CRM, Contacts, Inventory, POS and Manufacturing; retained the five approved Spectrum accents.
- Enlarged catalog headings, tabs, chips, card text and version metadata.

### Settings Center

- Settings context now shows human-readable company and user names with IDs as fallback.
- Reset confirmation text names the active category.
- Scope labels are clearer: `Installation-wide`, `Company` and `Personal`.
- Sticky settings navigation is offset below the topbar; fields, inputs and file controls are readable and contained at 320 px.

## Measured typography and layout

Computed values were sampled at 100% browser zoom from the matching before/after captures in `screenshots/phase-12-before-20261130/` and `screenshots/phase-12-after-20261130/`.

| Area | Before | After |
| --- | --- | --- |
| Page `h1` | 25 px phone / 32 px desktop | 26 px phone / 26–30 px desktop |
| Auth `h1` | 28 px sampled | 28–30 px sampled |
| Dashboard panel `h2` | 12–13 px | 16 px phone / 18 px desktop |
| Support and table text | 8–11 px | 11–12 px |
| Inputs and field labels | 10–12 px | 12–13 px |
| 320 px `/settings` | `scroll 373 > inner 320` | `scroll 320`, no overflow |

The metrics script samples the first matching element for each selector, so it is evidence of the computed scale rather than an exhaustive audit of every node. Font loading was confirmed from the built assets: Space Grotesk Variable for headings and Inter Variable for interface text.

## Screenshots

Both folders contain the same 36 full-page captures — auth, dashboard, list, Application Center, Settings Center and POS at 320×640, 390×844, 768×1024, 1024×768, 1440×900 and 1920×1080 — plus `metrics.json`. Each capture was checked for page errors, console errors, HTTP errors and horizontal overflow; none were found.

- Before: `screenshots/phase-12-before-20261130/`
- After: `screenshots/phase-12-after-20261130/`

## Validation

| Command | Final result |
| --- | --- |
| `npm run typecheck` | passed |
| `npm test -- --run` | 42 files / 190 tests passed |
| `npm run build` | passed; only the two pre-existing Zod comment annotations and the unchanged >500 kB main-chunk advisory |
| `npm run smoke:responsive` | passed: 9 viewports, 7 checks each, no page/console/HTTP errors |
| `npm run smoke:workflows` | passed: 12/12 workflows A–L, no page/console/HTTP errors |
| Capture harness | 36 screenshots per phase; no page/console/HTTP errors or overflow |
| Sticky overlap check | passed at 320/768/1440/1920; sampled headings land at or below the sticky topbar |

Two first-pass smoke runs immediately after an earlier rebuild hit transient browser resource and `localStorage` errors. Both passed on a clean rerun with no code change; the final source was then rebuilt and revalidated with the results above.

## Limitations

- No human or vision-enabled visual review was available. These captures and computed metrics are evidence only; they do not constitute visual approval.
- Formal WCAG 2.2 AA conformance is still not claimed. See `docs/accessibility-report.md`.
- Only the installed Playwright Chromium 149 was available; Firefox, WebKit and physical-device rendering were not checked.
- The approved logo, wordmark and Spectrum guidelines PDF were not found in the project folder, so no replacement mark was invented.

## Release state

- `DESIGN.md`, `README.md`, `PRODUCT.md` and `CHANGELOG.md` were updated for the refined type scale, development-only navigation and the new checkpoint.
- Version bumped to `1.0.0-rc.2`; the commit and local tag `v1.0.0-rc.2` are local only. Nothing was pushed, published or deployed.
- The Phase 11 commit `268259d` and local tag `v1.0.0-rc.1` remain intact.
