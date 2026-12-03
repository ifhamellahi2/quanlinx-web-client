# Spectrum V2 Phase 09.3 — Mobile, Tablet & Adaptive Experience

Phase 09.3 turns the responsive foundation into intentionally designed phone and tablet experiences while
preserving every completed desktop correction. Frontend only; mock providers unchanged; no live Odoo, backend or
native app.

Starting point: `845728c` / `spectrum-v2-connect-polish-local` (248 tests, 12/12 workflows).

## 1. Primary mobile navigation

The bottom bar is now a fixed, role-aware four-destination navigation:

**Home · Apps · Connect · You** (`grid-template-columns` adjusts to three when Connect is unavailable).

- **Home** → business overview.
- **Apps** → `/apps/launcher`: a dynamic launcher (new `AppsLauncherPage`) built entirely from the navigation
  provider. It lists every installed *and authorized* application — including previously unknown ones such as
  Field Service and Equipment Rental — with their metadata-declared destinations grouped and expandable, plus
  search across application and destination names. Application Center remains reachable from the launcher footer.
- **Connect** → `/work/discuss`, rendered only when the `discuss` capability is installed and authorized.
- **You** → the account/workspace sheet: workspace switching, My profile, Personal preferences, Settings,
  Administration (admins only) and Sign out. No company selector returns to the main chrome and Settings stays
  inside the account experience.

Old "Overview/Sales/Inventory/More" mobile items and the duplicated applications list in the More sheet were
removed; the desktop sidebar is untouched.

## 2. Mobile Connect

Dedicated single-pane flow at ≤899px using the polished components:

- the rail is the **conversation navigation screen** (Business Inbox, Mentions, My activities, Following, Channels,
  Direct messages, Record threads, search);
- selecting a conversation (or a view) hides the rail and shows one **focused conversation** with a 44px back
  button; back returns to the list — no long vertical rail+conversation stack;
- composer remains anchored (sticky) with safe-area padding, 16px text, 44px tools, on-focus scroll-into-view for
  the virtual keyboard;
- message actions are always visible on touch, linked records and record chips preserved;
- **per-conversation drafts** are kept in memory so switching conversations does not lose text;
- tablet portrait (768) uses the same intentional single-pane flow; tablet landscape ≥900 and desktop keep the
  catalogue rail + conversation split (rail 230–292px).

## 3. Mobile Record Pulse

Record Pulse now renders collapsed on small screens as a discoverable "Show activity, conversation, changes and
files" control (44px), expanding in place to the four tabs. Desktop is unchanged (always expanded). Actor
identities, relational/selection formatting, notes and links are the same on every device; the panel no longer
adds a long history block beneath every mobile record by default.

## 4. Settings, administration, business apps

The existing Settings experience (horizontal category selector ≤960px, draft guard, dynamic app settings,
Application Center) is unchanged and reachable from **You → Settings**. Administration is available to admins from
the same sheet. Universal lists, forms, finance, POS, barcode, manufacturing and other specialized workspaces keep
their Phase 08/09 responsive behavior; the new screens did not hide any business functionality.

## 5. Tablet decisions

| Category | Behavior |
| --- | --- |
| Tablet portrait (768–899) | four-tab bottom navigation, touch-first single-pane Connect, stacked records |
| Tablet landscape (900–1080) | desktop shell (sidebar) and Connect split with a narrower 230–250px rail |
| ≥1080 | full desktop composition |

Both touch and keyboard/mouse remain supported (links/buttons are real interactive elements; no drag-only flows).

## 6. Evidence

`screenshots/spectrum-v2-phase-09-3-mobile/`

- `before/` — **18 authentic baseline captures** from `845728c` (desktop, tablet, mobile) including the documented
  baseline defects: mobile composer tool targets at 32–36px, dot chart columns clipped on phones, old primary nav.
- `after/` — **20 populated captures** + `geometry.json` + `index.json`: desktop dashboard/list/finance/POS/Connect,
  tablet landscape and portrait Connect, Home, dynamic Apps launcher, Connect list/conversation/composer, mobile
  Record Pulse (collapsed, expanded, Changes), Settings, Finance, POS and 360px home. The polish-conversation
  harness (`spectrum-v2-connect-polish-evidence.mjs`) also re-ran at 19 screens with 0 issues and the 09.1
  alignment harness at 13 screens / 0 issues.
- Geometry after: every screen's bottom bar reads **Home, Apps, Connect, You**; Connect rail hidden in the focused
  conversation and visible on the list; no horizontal overflow or clipped controls; all touch targets ≥44px.
- Human visual approval: **unavailable to the agent** (no image rendering); measurements and screenshots are
  evidence, not approval.

## 7. Performance

No new dependencies. The launcher, Connect pane logic and Pulse toggle are small additions; route code-splitting is
unchanged (launcher is a lazy route). Entry bundle unchanged. No layout-shift or cold-load profiling was performed;
this is stated rather than claimed.

## 8. Validation

- `npm run typecheck` ✓
- `npm test -- --run` — **254 tests / 52 files** ✓ (248 preserved + 6 new: Apps launcher discovery/filtering, primary
  nav labels, compact Connect list↔conversation and back, per-conversation drafts, compact Pulse expand). One
  full-suite run showed a single AppShell flake under load; isolated file and full rerun pass 254/254.
- `npm run build` ✓
- `npm run smoke:responsive` — 9 viewports × 20 checks ✓
- `npm run smoke:workflows` — 12/12 ✓
- Phase 08 responsive audit — 0 issues / 11 viewports × 32 routes ✓
- Phase 09.1 account-menu alignment — 13 screens, 0 issues ✓
- Phase 09.2 Connect polish evidence — 19 screens, 0 issues ✓
- Phase 09.3 evidence — after: 20 screens, 20 geometry records, 0 issues ✓

## 9. Known limitations

- Virtual-keyboard behavior is simulated through focus scroll and sticky composer; no real-device keyboard test.
- Firefox/WebKit and physical devices remain untested (Chromium-only environment).
- Drafts are session-local (browser memory), matching the mock provider scope.
- Mobile Administration and Settings reuse desktop routes; no separate mobile information architecture beyond the
  category rail and four-tab shell.
- Odoo integration, backend services and native apps remain out of scope.

Phase 09.3 stops here for owner visual review. Phase 10 is not started.
