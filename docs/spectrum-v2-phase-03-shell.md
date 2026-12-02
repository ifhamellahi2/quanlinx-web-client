# Spectrum V2 Phase 03 — Application shell and navigation

Status: **complete for review**. This is a frontend-only shell and navigation pass over the existing mock application. Business screens, providers, and workflows keep their prior behavior.

## Scope honored

- React and TypeScript only. No backend, database, live Odoo integration, new authentication or permission infrastructure, or Odoo core change.
- Existing mock providers, contracts, routes, settings/app-center/administration demos, tests, and workflows A–L are preserved.
- Individual business screens were not redesigned; they render inside the new shell via the existing `<Outlet />`.
- Nothing was pushed, published, or deployed.

## Shell anatomy

| Area | Behavior |
| --- | --- |
| Sidebar | 240 px expanded / 64 px collapsed, 36 px nav rows, 14 px nav text, 20 px icons, 4–6 px scrollbar, consistent indentation and single active-leaf styling |
| Navigation | Built from the provider’s installed/enabled/authorized catalog; dependencies and availability rules are untouched; Settings, Application Center, Administration, and Field Studio leave the ordinary business nav |
| Active route | One canonical destination owns each shared path (for example Contacts owns `/contacts`); active app and group auto-reveal without collapsing groups the user already opened |
| Collapsed sidebar | Text-only brand hidden, no invented logo, tooltips and app popovers support navigation and expansion, account control remains |
| Header | 56 px; breadcrumb with page location; compact search trigger (200×34 px on desktop); notifications; no profile or company selector |
| Search | Click or `Ctrl/Cmd+K` opens the command palette grouped into Applications, Business records, Actions, Settings, and Reports, with keyboard navigation, selected state, loading, empty, and no-result states |
| Account menu | Bottom sidebar only: avatar/name/workspace, My profile, Personal preferences, Switch workspace, Settings, Sign out; portalled, viewport-positioned, keyboard and Escape/outside-click dismissal |
| Workspace switching | Authorized workspaces/companies and the current company inside the account menu; selection reuses the existing `setCompanyId` behavior and updates frontend state |
| Notifications | Existing notification data/mark-read behavior in a refined popover with unread indicators and consistent spacing |
| Mobile/tablet | Compact header, bottom primary navigation, a More menu with workspace switching, account access, Settings, and Sign out; 44 px touch targets; menus fit 320 px viewports |

Settings remains reachable from the account menu, and the Settings Center nav now links to Application Center and (for admins) Administration, so removing those destinations from the business sidebar does not strand any existing demo.

## Files

- `src/layouts/AppShell.tsx` — V2 shell: dynamic sidebar, active-route resolution, breadcrumbs, command palette, notifications, account/workspace menu, mobile navigation.
- `src/spectrum/v2.css` — scoped V2 shell tokens, typography, dimensions, scrollbars, popovers, account menu, command palette, responsive rules.
- `src/settings/SettingsCenterPage.tsx` — Application Center and Administration utility links in the settings nav.
- `src/index.css` — settings-nav divider/utility styling.
- `src/settings/metadata.ts` — notification-preference action exposed from the profile dialog’s existing settings metadata.
- `src/layouts/AppShell.test.tsx` — shell regression coverage for canonical active leaf, auto-reveal, account workspace switching, Settings access, collapsed navigation, and profile/preference shortcuts.
- `src/engine/views/UniversalViews.test.tsx` — activity fixture dates made relative to today so overdue/upcoming filtering no longer depends on the calendar.
- `scripts/spectrum-v2-shell-capture.mjs` — screenshot, computed-style, overflow, clipping, contrast, and dimension harness.
- `screenshots/spectrum-v2-phase-03-shell/` — 16 screenshots and `metrics.json`.
- `package.json` — added `capture:shell`.

## RC.2 stash reconciliation

The preserved `stash@{0}` (“WIP RC.2 corrections before V2 Phase 01”) was inspected rather than applied wholesale. Shell-relevant ideas were reimplemented against the V2 shell: active leaf paths, auto-reveal and preserved expanded groups, subtler nested navigation, collapsed controls, and a mobile menu structure. Stash hunks covering dashboard, settings, POS, and global index styles were left unapplied because they are outside this phase and would overwrite Phase 01/02 presentation.

## Validation

| Command | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm test -- --run` | 43 files, 200 tests passed |
| `npm run build` | Passed; only pre-existing Zod/Rollup comment warnings and the >500 kB main-chunk advisory |
| `npm run smoke:responsive` | Passed, 9 viewports × 7 checks |
| `npm run smoke:workflows` | Passed, 12/12 workflows A–L |
| `npm run capture:shell` | 16 screenshots; zero overflow, clipping, font, contrast, dimension, or runtime issues |

Measured desktop shell: sidebar 240/64 px, header 56 px, nav row 36×215 px, search trigger 200×34 px, one active destination. Tablet/mobile: header 56 px, 44×44 px search/notification controls, bottom-nav rows 51 px high, no horizontal overflow at 768, 390, or 320 px. Metrics for every capture are recorded in `screenshots/spectrum-v2-phase-03-shell/metrics.json`.

Captured viewports: 1440×900, 1280×800, 768×1024, 390×844, and 320×640.

## Limitations

- Human visual sign-off is still required; computed DOM evidence is not approval.
- Only installed Chromium was available; Firefox, WebKit, and physical devices were not tested.
- Sidebar collapse state is local UI state and intentionally not persisted across reloads.
- Search, notifications, and workspace switching remain mock-provider behavior; no live integration was added.
