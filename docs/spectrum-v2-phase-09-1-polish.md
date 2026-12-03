# Spectrum V2 Phase 09.1 — Final Visual Polish

Focused, owner-directed polish pass on top of `c248644` / `spectrum-v2-phase-09-local`. Frontend only; all mock
providers, metadata architecture and workflows preserved.

## Corrections

1. **Account menu (critical).** Root cause found via CDP matched-rules inspection: a legacy Phase-01 rule
   `.menu-item > span:first-child { flex-direction: column }` out-specified the V2 label rule, stacking icon above
   text. The legacy rule was deleted; rows are now horizontal with 18px icons, 14px labels, 10px icon gap,
   38px desktop rows and 44px touch rows. Geometry checks: 10 failing items before (gaps −39…−74px) → 17/17
   horizontal after, 0 issues. Personal preferences now uses a profile icon, not a duplicate Settings icon.
2. **Sign-in.** New brand composition (larger wordmark, “A calmer world of business.”, “Powerful underneath.
   Peaceful on the surface.”, restrained multicolor dot artwork), marketing paragraphs and numbered list removed,
   repeated “Workspace access” labels removed, borderless 420px form, compact expandable Demo access (native
   `details`, autofill preserved), consistent treatment on all auth screens.
3. **Workspace switcher.** Longer trailing allowance, wrapping company names, full-name `title` discovery on desktop
   and mobile; switching stays inside the account menu.
4. **Dashboard.** Duplicate “Business overview” eyebrow removed, metric padding tightened, widget-count footnote
   removed (its behavioral coverage moved to `collectActiveWidgets`, still asserting 5→6 widgets after installing an
   application).
5. **Dot-matrix chart.** Periods now render a small group of dot columns (1–4 derived from the data, never hardcoded
   to seven periods), circular dots (was `border-radius: 2px`), Spectrum Sage fills, neutral inactive dots, unit
   remains data-derived (`niceUnit`) and disclosed in the caption/aria-label; tooltip font kept 11px with existing
   placement. No data or scale deception.
6. **Shared alignment.** Native scrollbar arrows hidden on horizontal tab strips (engine form tabs, finance nav,
   settings nav); sidebar/account hover and active states unchanged.

## Evidence

`screenshots/spectrum-v2-phase-09-1-polish/after/` — 13 screens (sign-in, demo expanded, create account, dashboard
upper/lower, revenue chart hover, expanded/collapsed sidebar, desktop account menu, workspace switcher, record,
mobile sign-in/dashboard/account menu), `geometry.json` with per-item icon/label geometry, `index.json`.

**Before screenshots could not be retained:** a re-run of the capture harness overwrote the pre-fix set. The
pre-fix defect evidence is the recorded first run — 10 issues, every account-menu item “icon and label are not on
one horizontal row”, gaps −39/−74/−64/−33px — reproduced live via DOM inspection before the fix. This limitation is
stated rather than papering over it; human visual approval remains outstanding (the agent cannot render images).

## Validation

typecheck ✓ · 224 tests / 47 files ✓ · build ✓ · responsive smoke 9×20 ✓ · workflows 12/12 ✓ · capture geometry
0 issues. Bundle entry unchanged at 854.8 kB raw / ~254 kB gzip (no new dependencies).

## Remaining limitations

Before screenshots not retained (above); Chromium-only; no physical-device or screen-reader testing; universal
engine markup exception unchanged.
