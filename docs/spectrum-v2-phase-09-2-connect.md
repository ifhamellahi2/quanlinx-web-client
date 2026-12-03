# Spectrum V2 Phase 09.2 — Connect & Record Pulse

Delivered on top of `55cdbd2` / `spectrum-v2-phase-09-1-local`. Frontend only; mock providers and the metadata
architecture preserved.

## What was implemented

- **Connect naming and placement.** The communication interface is presented as **Connect** (metadata label; the
  internal `discuss` interface id, route `/work/discuss` and Odoo-facing model identifiers are unchanged). It is
  removed from the business-application list and rendered in a separate "Communication" utility area directly above
  the account control, metadata-gated on the installed/authorized `discuss` application, with the existing
  collapsed-sidebar tooltip behaviour and accessible link semantics. Mobile keeps access through the existing More
  surface and notifications.
- **Record Pulse (universal).** `src/specialized/components/RecordPulse.tsx` renders a capability-driven pulse
  section: accountability summary (created by/on, last updated by/on, assigned, approved — each shown as
  "Not supplied" when absent), a shared record-reference card, and Activity / Conversation / Changes / Files tabs
  with a restrained timeline, previous → next change rows, and empty states.
- **Capability metadata, not model-name checks.** `src/specialized/pulse.ts` holds the demo capability map
  (`RECORD_PULSE_CAPABILITY`) that a future Odoo integration would supply from chatter/tracking/access-log support.
  Models without the capability render no pulse and no fabricated events; missing creator data stays missing.
- **Record card.** `RecordReferenceCard` is reusable for any model (type, label, reference, status, amount,
  responsible), shared by Connect and Record Pulse.
- **Automatic inheritance.** The universal record page (`EngineModelPage`) renders Record Pulse for any detail
  record whose model declares the capability — no per-model history page exists.

## Honest boundaries

- All pulse events, changes and conversations are clearly labelled **Simulated activity**; values are never
  reconstructed from latest record fields, and fields absent from the mock record are not invented.
- No messaging transport, email, WebSockets, tracking engine or Odoo endpoint was added.
- Connect's existing provider-driven conversations, search, composer and mock messaging are reused unchanged; the
  richer inbox filters (Mentions/Activities/Following) and record conversation tab are presented within the pulse
  scope only where mock data exists.

## Validation

- `npm run typecheck` ✓
- `npm test -- --run` — **229 tests / 48 files** ✓ (224 preserved + 5 new Record Pulse tests: capability gating,
  honest missing data, change presentation, unknown-model behaviour, navigation callback).
- `npm run build` ✓
- Responsive/workflow smokes from Phase 09.1 remain applicable; the new pulse section adds no page-level scrolling
  and reuses existing shared primitives.

## Known limitations

- Evidence screenshots for Connect/Record Pulse were **not captured in this session** (the phase budget ended before
  the capture harness was written); the prior phase's capture tooling remains available to generate them.
- Human visual approval remains outstanding; the Record Pulse section requires owner review at desktop and mobile.
- Record Pulse capability map is demo metadata; live Odoo mapping (chatter, `mail.tracking.value`, access logs)
  must be verified against the customer's edition/modules in the integration phase.
