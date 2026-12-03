# Spectrum V2 — Known Limitations (Phase 09 final)

## Architecture and scope

1. **Frontend only.** No backend, database, live Odoo integration, real authentication, payments, stock moves,
   manufacturing execution, accounting posting, email, external storage or Odoo core changes exist in this build.
   Every business effect is a browser-local mock. Frontend visibility restrictions are presentation, not
   authorization; production access control remains Odoo's responsibility.
2. **Simulated-backend bundle weight.** The entry chunk is 854.8 kB raw because the demonstration's simulated
   backend (demo catalogs + providers) ships in the entry. See `spectrum-v2-performance-report.md`; the <500 kB
   target is not met and cannot be met without replacing the mock layer that a live integration will replace.
3. **Synthetic verification is not Odoo compatibility.** Metadata compatibility tests (stress fixtures,
   equipment-rental, Field Service) prove frontend renderer behavior only.

## Presentation

4. **Universal engine views keep engine-owned markup** (list/form/kanban/calendar/graph/pivot/activity). They
   inherit V2 tokens and typography through remapped global variables and pass every responsive/contrast sweep, but
   they do not compose the `Layout.tsx` primitives. Rewriting them is intentionally deferred to avoid rebuilding the
   view engine.
5. **Compact controls by design:** `.button--sm` (32px) in application-card rows; chip remove buttons 32px
   desktop/44px touch; POS cart row inputs 34px inside dense table rows on desktop.
6. **No custom scrollbar styling** is claimed; contained scrollers use native scrollbars.
7. **Dot-matrix chart tooltips** are hover/focus-only and intentionally excluded from overflow measurement; on
   very narrow screens the chart compresses columns rather than scrolling (labels verified to fit at 320px).

## Verification gaps (require humans or other environments)

8. **No human visual approval.** The authoring agent cannot render images; all 64 Phase 09 screens (and earlier
   phase captures) are stored evidence, not approvals. The release candidate requires the owner's visual
   acceptance.
9. **Browser coverage is Chromium-only.** Firefox/WebKit are not installed in this environment; Playwright reports
   this explicitly rather than emulating.
10. **No physical-device testing.** Mobile/tablet evidence uses Chromium device emulation (touch/pointer
    verified); browser zoom was emulated via viewport width (125% → 720px, 200% → 360px), not real zoom.
11. **Accessibility gaps:** screen-reader output, full keyboard-only completion of every workflow, per-route
    contrast exhaustiveness, real reduced-motion behavior. See `spectrum-v2-accessibility-report.md`.
12. **Flaky-test environment sensitivity:** unit suites must not run concurrently with browser harnesses;
    contention caused the Phase 08 timeouts (documented in the performance report).
13. **Unmeasured runtime characteristics:** layout shift, long-task profiling and cold-load timing were not
    instrumented; bundle sizes are the recorded performance evidence.

## Unsupported functionality (honest disclosure)

14. Named Odoo reports (General Ledger, Trial Balance, etc.) are not implemented; `ReportView` renders supplied
    values only. Unsupported specialized layouts (e.g. `dispatch-board`, `rental-week-grid`) and unsupported
    widgets are preserved with explicit explanations, never silently discarded.

## Phase 09.2 communication

- Connect messages and Record Pulse notes are separate mock stores; only note persistence crosses record visits.
- Attachments carry metadata only; nothing is uploaded.
- Mentions aggregation is a client-side scan of the current workspace's mock messages.
- Marketing website lives outside this repository (now ignored); it has no independent Git repository yet.
- Mobile Connect uses the responsive stack; dedicated mobile/tablet communication architecture is Phase 09.3 scope.
