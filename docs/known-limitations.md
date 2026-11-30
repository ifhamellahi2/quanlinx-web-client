# Known Limitations — v1.0.0-rc.1

## Unchanged by design

- Frontend only. Authentication, permissions, records, calculations, workflow transitions, audit events, file bytes, messaging, payments, barcode hardware and imports are simulated with synthetic data in browser memory or browser storage. No Odoo or backend service is contacted.
- Dynamic engine mutations are browser-memory only and reset on reload. Specialized, settings, application and administration state persists in browser-local storage keys (`quanlinx.settings.v1`, `quanlinx.mock-applications.v1`, `quanlinx.administration.v1`, `quanlinx.specialized.v1`, `quanlinx.mock-auth.session`).
- All business examples use synthetic `.example` identities and are labeled simulated in the interface.
- Odoo remains the future authority for business rules, permissions, validation, aggregation and workflow execution. No compatibility with any Odoo version has been tested.
- No SaaS, subscription, database provisioning, hosting, deployment or third-party integration work is included.

## Performance limits

- The main chunk exceeds Vite's default 500 kB uncompressed advisory. `react-dom-client.production.js` alone contributes roughly 645 kB rendered, so the target is unreachable with the current React stack without removing or rewriting core dependencies. The warning threshold was not raised.
- Initial JavaScript near 150 kB gzip is not achievable with React, Router, Query and Zod all present. Route-level splitting reduced initial transfer by ~12%, which is the measured limit of the low-risk work.
- Throttled timings vary with host load: steady-state cold FCP was 3.2–3.4 s, while runs taken during concurrent builds reached 8.4 s wall. Treat these as environment-sensitive measurements, not SLA numbers.

## Accessibility and visual verification

- WCAG 2.2 AA is a target, not a certification. No formal audit, contrast-ratio sweep, screen-reader session or assistive-technology user testing was performed.
- Screenshots were generated and checked programmatically for page errors and overflow only. No visual inspection was possible in this session, so perceptual polish is not verified.
- Only installed Playwright Chromium was available. Firefox, WebKit, native Safari and physical-device rendering are unverified; mobile results are viewport emulation.
- Wide tables, Kanban boards, timelines and document previews scroll inside bounded containers on small screens instead of reflowing into separate implementations.

## Functional scope

- Customization workspace changes are a metadata preview; they do not alter engine metadata or runtime behavior.
- Planning has no external calendar sync; documents store metadata only; discuss messages are never delivered; export downloads are formula-safe text, not authoritative reports.
- `mobileList.action` is declarative metadata only.
- Three company presets are demonstration configurations; switching them changes scoped metadata and records, not real tenant isolation.
- No production identity, authorization, encryption, retention or audit guarantees are provided by the mock providers.

## Smoke harness assumptions

- `npm run smoke:responsive` and `npm run smoke:workflows` expect a production preview at `http://127.0.0.1:4173/` (override with `SMOKE_BASE_URL`).
- The harness injects fresh browser-local sessions and app flags; it does not test sign-in persistence across browser restarts beyond what the mock provider simulates.
- A favicon 404 is ignored in the browser error checks because the static preview has no favicon asset; other HTTP errors fail the run.
