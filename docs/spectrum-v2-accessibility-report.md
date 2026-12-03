# Spectrum V2 — Accessibility Report (Phase 09)

Evidence-based findings from the final build. **No WCAG compliance is claimed.** Screen-reader output, real devices
and real browser zoom were not tested; those remain outstanding.

## Verified

| Area | Evidence |
| --- | --- |
| Text contrast | Computed-style probe over 6 representative pages; 5 sub-4.5:1 pairs found and corrected (see `spectrum-v2-final-visual-audit.md`); final sweep reports 0 pairs below 4.5:1 on `#FFFEFA/#F5F3EF` surfaces |
| Touch targets | Automated sweep: all interactive elements ≥44px on touch (≤820px or pointer:coarse), ≥36px desktop controls, 32px compact inline variants |
| Typography scale | Ordinary business text is 13–14px (forms, tables, records); 11–12px is used for secondary metadata, badges, hints and captions; the automated floor is 11px and no sub-11px text remains flagged |
| Focus visibility | `:focus-visible` outlines defined globally (`var(--focus-ring)`, 2px information-blue outlines on specialized/engine controls) |
| Keyboard navigation | Command palette keyboard model (arrows/Home/End/Enter/Esc), sidebar arrow-key navigation, Radix menus/dialogs with focus trapping; exercised by the workflow smoke and palette captures |
| Labels | Inputs render associated `<label for>`; icon-only buttons carry `aria-label` (audit checks name fallbacks) |
| Dialog semantics | Radix `Dialog.Title`/`Description` present (profile dialog, record preview, confirmation dialogs) |
| Chart alternatives | Dot-matrix columns are focusable with `title`/tooltip text; values repeat in adjacent numeric panels; `aria-hidden` used for decorative marks |
| Reduced motion | `prefers-reduced-motion` disables dialog/menu/toast animations |
| Escape/dismissal | Popovers and palettes close on Escape and outside click (captured states) |

## Measured but limited

- Browser zoom was emulated (125% → 720px viewport, 200% → 360px); real zoom reflow was not exercised.
- Contrast was probed on 6 pages, not every route; unusual combinations (e.g. badges on tinted rows) inherit the
  same token pairs, but no exhaustive per-route contrast table exists.

## Not tested (explicitly outstanding)

- Screen-reader announcements and reading order (only semantic structure and roles were verified).
- Physical-device interaction (touch latency, OS-level accessibility).
- WCAG conformance of every color combination on every route.
- Keyboard-only completion of every workflow end-to-end (spot-checked via smoke flows and palette).

## Sizing judgment (§15)

11px text remains in badges/meta rows; ordinary business text is 13–14px per the V2 standard. This is reported as
"appropriate by design", not as evidence of comfortable readability for every user — human review is requested for
the 11–12px secondary metadata.
