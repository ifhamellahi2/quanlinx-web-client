# Spectrum V2 Phase 08 — Mobile, Tablet & Adaptive Interfaces

Phase 08 completes the responsive and adaptive presentation of the QuanLinx Spectrum V2.0 frontend. It keeps the
Phase 01–07 checkpoints intact (`ddec3f0` / `spectrum-v2-phase-07-local` baseline), adds no backend, and preserves
every provider contract, mock workflow and test outcome.

- Baseline: `ddec3f0` / `spectrum-v2-phase-07-local`
- Work branch: `feature/spectrum-v2`
- Scope: frontend only, browser-local demonstration providers

## 1. Responsive audit (before implementation)

A measurement sweep (`scripts/spectrum-v2-phase-08-audit.mjs`) inspected 32 route families × 11 viewport scenarios
(8 required viewports plus mobile landscape, a 125%-zoom emulation and a keyboard-reduced viewport height), checking
horizontal overflow, off-viewport elements, touch-target heights and sub-11px text. The first sweep reported 200
measured defects; the categories below were all corrected. The final sweep reports **0 issues across 11 viewports ×
32 routes**.

Defects found and fixed:

| Area | Defect | Fix |
| --- | --- | --- |
| Dashboard | Unstyled native period select (18px tall at every viewport) | `.dash-period` sized to V2 inputs; 44px on touch |
| Dashboard | 34px action buttons and 18px panel links on touch | 44px controls; panel links became inline-flex targets |
| Finance | `.fin-page .button` forced 34px over the shared touch layer | Finance-owned touch block (component chunk loads after the global layer) |
| Finance | 26px density toggle, 26px pager buttons, 16px inline row links | 32px desktop minimum, 44px on touch |
| Finance | Sort headers and table header text at 10px | 11px |
| Universal views | 30px view-switcher tabs, 30px row actions, 30px kanban card titles/stage selects | 36px desktop minimum, 44px on touch, kanban stage select styled |
| Engine forms/kanban/pivot/calendar/activity | 44px touch rules only applied ≤600px | Extended to ≤820px and `(pointer: coarse)` so landscape phones and tablets are covered |
| Settings | Boolean toggle widget rendered unstyled (24px) because settings pages never loaded `engine.css` | `SettingsField` imports `engine.css`; toggle 44px on touch, chip remove buttons 32px/44px touch |
| Settings | Category rail fields stuck at ≤600px mobile rules | Settings mobile block extended to ≤820px/pointer-coarse |
| Application Center | 34px segmented tabs and chips; 30px card actions | Segmented/chip 44px on touch; `.button--sm` 32px desktop |
| App detail/configure | 10px breadcrumb links, 17px back link | 11px breadcrumbs, 32px inline-flex targets, 44px on touch |
| Auth | Form controls and links under 44px on touch | Auth touch block covers ≤820px/pointer-coarse |
| Shell | Search/notification triggers under 44px outside ≤600px | Covered by the shared touch layer |

Measurement methodology notes (also used to avoid false positives): elements inside contained-scroll containers
(`.table-scroll`, `.engine-table-scroll`, `.fin-table-wrap`, `.engine-line-items__scroll`, `.engine-kanban__columns`,
`.engine-graph__chart-scroll`, timeline/board scrollers), `.sr-only` links and opacity-0 hover tooltips
(`.dot-chart__tooltip`) are excluded; each exclusion was verified by direct probe (for example, dot-chart labels
measure 14–23px inside 34px columns, so the chart fits narrow screens and only the invisible tooltip inflated
`scrollWidth`).

## 2. Shared adaptive layer

`src/responsive/responsive.css` gained a single shared touch layer:

- applied at `(max-width: 820px), (pointer: coarse)` so tablets and landscape phones (844px wide) are both covered;
- raises `.button`, `.input`, `.select`, native `select`, segmented tabs, chips, select triggers, breadcrumbs,
  back links and finance/dashboard inline links to 44px where they do not already define it;
- keeps documented dense exceptions (POS cart rows, `.button--sm` card actions) at their compact desktop sizes;
- component files own their own touch blocks (finance, dashboard, engine, settings, auth) where their selectors
  would otherwise out-specify the shared layer — per-route CSS chunks load after the main bundle, so equal-specificity
  global rules would lose.

Device-appropriate composition remains metadata-driven: no app-specific mobile CSS was added for any business
application.

## 3. Shell, navigation, search and account

The Phase 03 shell already provides the owner-approved structure (clean sidebar, no top-sidebar company selector,
compact global search, notifications, bottom account control, mobile bottom nav + More menu). Phase 08 verified and
hardened it:

- mobile bottom navigation is metadata-driven (`resolveMobilePrimaryItems`): Overview first, then authorized
  applications by availability — a previously unknown application takes a slot without app-specific code
  (regression test added);
- the More menu carries workspace switching (inside the account workflow, unsaved-change protection preserved),
  profile, personal preferences, settings and sign-out; no duplicate permanent navigation was introduced;
- the command palette adapts at small sizes (`100vw - 20px`, 82vh) and stays usable at a keyboard-reduced 520px
  viewport height (captured);
- notifications and dialogs (profile, transaction preview, Radix dialogs) fit `100vw - 24/32px` with
  `max-height: calc(100dvh - 32px)`.

## 4. Universal views and legacy migration (§25)

The universal engine views keep their engine-owned markup (documented as exceptions in Phase 07). They inherit the
Spectrum V2 identity because the legacy global tokens are remapped to the V2 palette (`--canvas #F5F3EF`,
`--paper #FFFEFA`, `--border #E7E4DE`, `--ink #292923`, `--muted #6C6B64`) plus V2 typography variables. Phase 08
corrections to their presentation:

- view switcher and form tabs ≥36px (desktop) and 44px (touch);
- list row actions, pagination, relation pagers and activity actions ≥36px desktop / 44px touch;
- kanban card titles and stage selects sized; stage select is the accessible alternative to drag-and-drop and now
  meets touch targets;
- tables keep the spreadsheet experience on desktop and the intentional card conversion on phones
  (`data-mobile-role` driven, already regression-tested), with contained scrolling on tablets;
- graph SVG text and legends 12px on touch; graph/pivot/line-item scrollers are contained;
- calendar keeps month/agenda modes with contained scrolling.

Per-view status: List/Form/Kanban/Calendar/Graph/Pivot/Activity inherit V2 tokens, shell typography and responsive
rules, but still use engine-owned class names rather than `Layout.tsx` primitives. This remains the single
documented legacy exception; no universal view was rebuilt in this phase.

## 5. Specialized interfaces on all devices

POS, barcode, manufacturing, reconciliation, documents, discuss, planning, import/export, previews and
customization were re-verified at every required viewport (audit + capture). POS keeps the 65/35 catalog/cart split
on desktop, stacks below 1080px, and keeps Checkout prominent; the focused inline checkout remains acceptable on
mobile (captured). Barcode keeps Enter keyboard-wedge simulation plus manual entry with touch-sized controls.
Manufacturing progress, planning timeline, discussion composer and settings/customization all preserve their
interactions on small screens; nothing was removed from mobile.

## 6. Synthetic adaptive verification (§24)

- `AppShell.responsive.test.tsx` (new test): a previously unknown application (`field-service`) claims a mobile
  primary slot from metadata alone.
- The audit and capture sweep includes `/apps/equipment-rental/configure` (synthetic application settings with
  dynamic metadata and widget controls) at all 11 viewport scenarios with 0 issues.
- The unknown `rental-week-grid` specialized layout remains preserved by `UnsupportedInterfacePage`, which itself
  uses shared primitives and adapts.
- Renderer reuse by layout type and unknown-layout fallback remain covered by `registry.test.ts`.
- Registered widgets keep working in settings after the `engine.css` import fix; unsupported widgets keep their
  explicit fallback.

## 7. Accessibility findings (§26)

Verified by code review and measurement: visible focus indicators (`:focus-visible` outlines across buttons,
inputs, tabs, records), accessible names on icon-only controls, logical breadcrumb/tab semantics, dialog focus
management via Radix primitives, `prefers-reduced-motion` rules disabling animations, 44px touch targets and ≥11px
text (audit-enforced).

Not tested (explicitly outstanding): screen-reader output, physical-device behaviour, browser zoom beyond the
emulated 125%/200% representation, reduced-motion on real devices, and keyboard-only navigation beyond the
command-palette flows exercised in smokes. No WCAG compliance is claimed.

## 8. Performance (§27)

Recorded from the final build (minified, unzipped):

- entry bundle `index-*.js` 854.8 kB (the pre-existing >500 kB advisory remains — it is the whole app shell plus
  V2 foundation; splitting it is out of scope for this phase);
- 51 lazy JS chunks totalling 1,357.9 kB — specialized pages, engine views, settings, finance and auth load on
  demand, preserving the Phase 07 lazy-loading boundaries;
- main CSS 167.5 kB; per-route CSS chunks (finance, auth, engine, dashboard, settings) load with their routes;
- `engine.css` was moved from the `FieldControl` chunk to `SettingsField` to remove a duplicated 31.4 kB CSS chunk
  that Phase 08's settings fix would otherwise have introduced;
- fonts are self-hosted variable fonts (`@fontsource`), loaded once;
- no new dependencies were added; layout-shift was not instrumented and is listed as unmeasured.

## 9. Viewport and scenario coverage (§28)

| Scenario | Method | Result |
| --- | --- | --- |
| 1920×1080, 1440×900, 1280×800, 1024×768, 768×1024, 390×844, 360×800, 320×640 | Automated (audit + smoke + capture) | 0 issues |
| Mobile landscape 844×390 | Automated, touch emulation (pointer: coarse verified) | 0 issues |
| Zoom 125% / 200% | Emulated as 720px and 360px viewports | 0 issues |
| Keyboard-reduced height 390×520 | Emulated; search palette and auth form captured | 0 issues |
| Populated tables, long values, loading/empty/error states | Existing fixtures via audit routes + workflow smoke | 0 issues; dedicated long-string fixtures were not additionally exercised |
| Physical devices, real browser zoom, Firefox/WebKit | Not available in this environment | Not run — reported as outstanding |

Firefox/WebKit: Playwright browsers for these engines are not installed in this environment; all browser evidence
is Chromium. Stated explicitly per §29.

## 10. Validation

- `npm run typecheck` — passed.
- `npm test -- --run` — **222 tests / 46 files passed** (221 preserved + 1 new adaptive-navigation test). Two runs
  exhibited timeouts/worker-spawn failures under machine load; a clean re-run passed everything, confirming flake
  rather than regression.
- `npm run build` — passed (existing large-chunk advisory recorded above).
- `npm run smoke:responsive` — 9 viewports × 20 checks, no page/console/HTTP errors.
- `npm run smoke:workflows` — 12/12 workflows A–L.
- Phase 08 audit — 0 issues, 11 viewports × 32 routes.
- Phase 08 capture — 60 screens, 0 overflow/clipping issues.

## 11. Evidence

`screenshots/spectrum-v2-phase-08-responsive/` contains 60 screens with interaction states (account menu, search
palette, notifications, More menu, POS cart and checkout, barcode scan, manufacturing progress, invitations),
`measurements.json`, `index.json` (screenshot index) and `audit.json` (sweep results). Screenshots and DOM
measurements are evidence only.

**Human visual approval remains outstanding:** the reviewing agent cannot render images, so no human has visually
inspected these screens. DOM measurements do not constitute human visual approval.

## 12. Known limitations

- No backend, database, Odoo integration, hardware integration or new authentication/permission infrastructure;
  all behaviour remains the existing mock providers.
- Universal engine views remain on engine-owned markup (documented exception, §4).
- The entry bundle advisory remains; splitting it is future work.
- Physical devices, Firefox/WebKit, screen readers and real browser zoom were not tested (§7, §9).
- Chip remove buttons and POS cart row inputs stay compact by design on desktop; on touch they meet the 44px layer
  except where documented (cart rows keep their 34px inputs inside table rows).

Phase 08 stops here. Phase 09 is not started.
