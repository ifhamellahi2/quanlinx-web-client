# Spectrum V2 Phase 01 — visual/presentation audit

This is an audit of the actual presentation layer, not a claim of human visual approval. Production screens remain on Spectrum V1.0.

## Method

- Source inspection of `src/index.css`, `src/responsive/responsive.css`, `src/spectrum/tokens.ts`, `src/components/ui/*`, `src/layouts/AppShell.tsx`, `src/app/App.tsx`, `src/pages/ComponentLabPage.tsx`, `src/pages/AuthPage.tsx`, and representative pages.
- Runtime DOM/computed-style checks with installed Playwright Chromium (`149.0.7827.55`).
- Full-page screenshots at 1440×900, 1280×800, 768×1024, 390×844, and 320×640 in `screenshots/spectrum-v2-phase-01/`.
- Automated checks: page/console errors, HTTP status, `document.fonts.check`, computed font/size/line-height, key dimensions, WCAG contrast for sampled pairs, document overflow, and clipped elements.

## Ranked findings in the existing V1 presentation layer

1. **Token drift (high).** `src/index.css` defines `--muted: #6C6B64`, while the V2 secondary target is `#77766F`. `src/spectrum/tokens.ts` maps both `secondaryText` and `neutral` to the same V1 variable. Other core hexes match, but V2 now has its own values instead of reusing the drifted ones.
2. **Two token sources (high).** Raw values live in `@theme`/`:root` in `index.css`; `spectrum/tokens.ts` contains only aliases. There is no TypeScript source of truth for hex values.
3. **Cascade duplication (high).** `index.css` contains repeated selectors and two responsive regimes (`584–686`, `1105–1199`) plus rules in `src/responsive/responsive.css`. Broad V2 overrides would be easy to add and hard to reason about.
4. **Control inconsistency (high).** Shared Radix/primitive components exist, but native `<select>` and raw inputs are still used in auth, dashboard, contacts, engine, administration, settings, and specialized screens. Keyboard behavior, visual states, and touch sizing diverge.
5. **Density mismatch (medium).** Desktop controls range from 28–36 px instead of a single 36 px grid; mobile patches add 44 px unevenly.
6. **Shell composition mismatch (medium).** The current shell uses a 248/76 px sidebar, 64 px header, top company switch, DEV Component Lab link, and account entries named `Profile details`, `Workspace preferences`, `Settings`, `Application Center`, `Sign out`. The V2 target removes the top company selector, standalone Settings/Application Center, dev tools, and demo configuration from the shell.
7. **Overlay and scroll complexity (medium).** Multiple z-index stacks (topbar 20, menus/popovers 60–80, command/dialog 90/91, toast 120) and many scroll containers make a global overlay change risky.
8. **Iconography constraints (medium).** Hugeicons is the only icon package, but callsites vary size and stroke. No logo asset exists in the repo; text branding is used in shell and auth. No emoji-as-icon was found in inspected UI; a few decorative text glyphs exist.
9. **Component Lab exposure/staleness (low–medium).** The route is always registered while sidebar/mobile links are `import.meta.env.DEV`-gated; the application catalog also points to `/dev/component-lab`. `NotFoundPage` still says “Return to Component Lab”.
10. **Settings demo controls (low–medium).** `SettingsCenterPage.tsx` includes a “Simulate save failure” control and demo banner; V2 presents only the target organization/application structure in the isolated lab.
11. **State API gaps (low).** `AlertState` has no action slot, there is no shared toast API, and visual/a11y snapshot coverage is minimal.

## What Phase 01 changed

- Added a lazy `/dev/spectrum-v2` route and a link from the existing Component Lab.
- Added a scoped stylesheet and prototype page; no production token, layout, or component rule was overwritten.
- Left V1 shell, settings, auth, engine, administration, specialized screens, provider contracts, mock data, and workflows untouched.

## Runtime evidence

`npm run build` emits a separate V2 CSS chunk (~28 kB) and V2 JS chunk (~36 kB). Pre-existing Zod/Rollup comment warnings and the >500 kB main-chunk advisory remain; no new build failure was introduced.

`node scripts/spectrum-v2-capture.mjs` produced 14 clean shots:

| Viewport | Captured tabs |
| --- | --- |
| 1440×900 | Foundations, Components, Shell, Settings, Access |
| 1280×800 | Foundations, Components |
| 768×1024 | Foundations, Components |
| 390×844 | Foundations, Components, Shell |
| 320×640 | Foundations, Components |

Observed checks:

- Fonts: `Inter Variable` and `Space Grotesk Variable` loaded in every shot.
- H1: `28px / 36px` Space Grotesk; page text: `14px / 20px` Inter.
- Header: `56px` at all widths. Search: `200 × 34px` desktop, `44 × 44px` mobile.
- Sidebar: `240px` expanded and `64px` collapsed at desktop. Nav row `36px` desktop / `44px` mobile.
- Buttons: `36px` desktop / `44px` mobile. Inputs: `38px` desktop / `44px` mobile.
- Tables: `56px` comfortable and `40px` compact; mobile tables remain inside a horizontal scroll container with 0 page overflow.
- Workspace padding: `24px` desktop and `16px` mobile.
- Contrast samples: body/canvas `13.2:1`, secondary/paper `4.52:1`, primary button `12.42:1`, success status `4.51:1`, danger status `4.8:1`.
- Horizontal overflow: `0` in all 14 shots. Clipped-element detector: empty in all 14 shots. No page errors, console errors, or HTTP errors.

Two earlier preview artifacts were fixed during capture: nested rows in the collapsed sidebar and a three-column metric grid inside the phone mock. Native text inputs are excluded from the clipping detector because horizontal scrolling of long input values is expected browser behavior.

## Limitations and unresolved visual decisions

- No human or vision-enabled reviewer approved the screenshots. The automated DOM evidence is not a substitute for visual sign-off.
- Only installed Chromium was available; Firefox, WebKit, and physical devices were not tested.
- The V2 page uses a real browser viewport but mock content; it does not prove every production record type, dense table, or long translation.
- The approved bloom mark is not present in the repo; branding remains text-only pending an approved asset.
- Whether to migrate the V1 muted token to `#77766F`, and how to consolidate the two responsive regimes, are Phase 02 decisions.
- The stale NotFound CTA and always-registered dev route were left unchanged to keep Phase 01 isolated.
