# Spectrum V2 Phase 02 — Customer-facing authentication

Status: **complete for review**. This is a frontend-only presentation and interaction pass over the existing mock authentication architecture.

## Scope honored

- React and TypeScript only.
- No backend, database, email service, real registration, real authentication service, security service, Odoo integration, or Odoo core change.
- Provider contracts, mock data, business logic, workflows A–L, and existing session behavior are unchanged.
- `Sign out` and all previous routes keep their existing mock behavior.

## Routes

| Route | Purpose |
| --- | --- |
| `/auth/sign-in` | Credentials, optional database selection, remember me, forgot-password link, demo fill, create-account link |
| `/auth/create-account` | Simulated account creation form with local validation only |
| `/auth/create-account/pending` | Simulated inbox confirmation; no email is sent |
| `/auth/sign-out` | Confirmed mock sign-out |
| `/auth/invitation/:token` | Invitation details and profile/password setup |
| `/auth/activate/:token` | Simulated activation |
| `/auth/forgot-password` | Mock recovery request |
| `/auth/recovery-confirmation` | Reset-link handoff for the demo |
| `/auth/reset-password/:token` | Mock password reset |
| `/auth/reset-confirmation` | Reset completion |
| `/auth/2fa` | Verification-code step |
| `/auth/recovery-code` | Recovery-code step |
| `/auth/session-expired` | Session-ended state |
| `/auth/access-denied` | Route-access state |

## Files

- `src/pages/AuthPage.tsx` — all auth screens, routes, and simulated create-account flow.
- `src/spectrum/auth-v2.css` — scoped auth presentation using V2 tokens.
- `src/spectrum/v2.css` — shared token source; comment updated for production auth use.
- `src/pages/AuthPage.test.tsx` — added create-account and V2 shell coverage.
- `package.json` — added `capture:auth`.
- `scripts/spectrum-v2-auth-capture.mjs` — screenshot and computed-style harness.
- `screenshots/spectrum-v2-phase-02-auth/` — 27 screenshots and `metrics.json`.

## Design application

- Exact V2 palette, Space Grotesk headings, Inter UI text, tabular numerals, and 4/8/12/16/24/32/40/48 spacing steps.
- 28/36 headings, 14/20 body, 13/18 UI text, and 12/16 metadata.
- Desktop inputs and buttons are 40 px; mobile touch targets are 44 px.
- Workspace padding is 24 px desktop and 16 px at 390/320 px; the auth card uses 32/24/16 px padding across the breakpoints.
- Hugeicons is the only icon source, used monochrome at 20 px.
- Text-only branding: no logo was invented.

## Create-account boundary

The create-account form validates full name, email shape, and password length locally, then navigates to a confirmation view. It does **not** call an authentication provider, create a user, grant a role, or send email. The confirmation routes into the existing demo invitation so the invitation and activation presentation can still be reviewed.

## Validation

| Command | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm test -- --run` | 43 files, 194 tests passed (190 existing + 2 Phase 01 + 2 Phase 02) |
| `npm run build` | Passed; only pre-existing Zod/Rollup comment warnings and >500 kB main-chunk advisory |
| `npm run smoke:responsive` | Passed, 9 viewports × 7 checks |
| `npm run smoke:workflows` | Passed, 12/12 workflows A–L |
| `npm run capture:auth` | 27 screenshots; no overflow, clipping, font, contrast, dimension, or runtime errors |

Captured viewports: 1440×900, 1280×800, 768×1024, 390×844, and 320×640. `metrics.json` records computed typography, dimensions, contrast, overflow, and clipping for every shot.

## Limitations

- Human visual sign-off is still required; DOM metrics are evidence, not approval.
- Only installed Chromium was available; Firefox, WebKit, and physical devices were not tested.
- The 2FA and recovery-code captures use the existing mock challenge from the `samira@quanlinx.example` sign-in.
- The create-account flow is intentionally a screen-and-navigation simulation, not a working registration system.
