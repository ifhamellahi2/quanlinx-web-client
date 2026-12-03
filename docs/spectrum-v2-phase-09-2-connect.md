# Spectrum V2 Phase 09.2 — Connect & Record Pulse (final)

Status: completed frontend capability with documented partials. Delivered on `db2214a`, preserving every earlier
checkpoint, tag and the RC.2 stash. Strictly frontend-only; no backend, no Odoo integration, no message delivery.

## Repository separation fix

The separate `quanlinx-website/` marketing project had been accidentally tracked in this ERP repository by an earlier
phase commit (`467dc87`). It is now untracked (`git rm -r --cached`, files untouched) and ignored via `/quanlinx-website/`
in `.gitignore`; the ERP repository tracks **0** website files. No independent website Git repository exists in the
workspace, so none was created (that belongs to the separate marketing session). History was not rewritten; the old
blobs remain in earlier commits only.

## Connect (customer-facing name; internal `discuss` id and `/work/discuss` route unchanged)

- **Placement**: separate "Communication" utility area above the account control; metadata-gated on the installed and
  authorized `discuss` app; collapsed-sidebar tooltip; not duplicated in business application navigation; mobile keeps
  access via the More surface.
- **Workspace**: dedicated viewport-aware composition inside the global shell — no specialized eyebrow, no oversized
  intro, no repeated warnings, one concise simulation note. Rail 260–292px, independent scroll for rail and message
  history, fixed header and anchored composer, single subtle disclosure.
- **Rail**: Connect title + total unread, conversation search, grouped navigation — Business communication
  (Business Inbox, Mentions, My activities, Following), Channels, Direct messages, with avatars/initials, meaningful
  unread counts and clear selected state. Groups and names come from provider data, never hardcoded.
- **Header**: compact 58–63px with name, participants/kind and in-conversation search.
- **Messages**: day separators, author grouping, avatars, 14px text, timestamps, reply/mention actions on hover,
  mentions, attachment metadata badges and linked business-record cards.
- **Composer**: message, record share (typed reference), metadata attachment, send; simulated only.
- **States**: loading, provider error with retry, no conversations in workspace, no selection, empty conversation,
  no message matches, no rail matches. Empty states never suggest sending without a conversation.
- **Workspace isolation**: conversations/messages filter by `companyId`; Mehran (company-1) and Northstar (company-2)
  fixtures verified with separate unread states; no cross-company leakage (tested).

## Record Pulse

Capability-driven (`RECORD_PULSE_CAPABILITY`) reusable section on any authorised detail record; no model-specific
page. Accountability summary (created/updated by/on, assigned, approved) with honest “Not supplied” states; record
reference card; tabs Activity / Conversation / Changes / Files; date-grouped timeline with avatars, restrained
markers, previous → next change rows; internal notes persisted in browser-local mock storage scoped by
company+model+record and displayed in Conversation; links to the record and to Connect.

Universal accountability columns are demonstrated through an isolated synthetic fixture and dev-only route
(`/dev/accountability`): columns Created by, Created on, Last updated by, Last updated on, Assigned to render only
when the metadata supplies them; a reduced view without those columns renders unchanged (tested).

## Mock interactions available

Send mock message, reply (quote), mention insertion, conversation/message search, marking conversations read,
record sharing (typed reference + legacy `[record]` parsing), attachment metadata, record navigation, internal note
creation, activity list from mock notifications, workspace switching. Nothing is delivered externally.

## Not implemented (honest)

- No real delivery, messaging transport, activity engine or attachment storage.
- Connect messages are not persisted into Record Pulse: only internal notes persist; sharing a record in Connect does
  not append to the record pulse timeline (the reverse affordances are links, not a shared store).
- “New conversation” is not offered because no provider capability exists.
- No live Odoo endpoints; capability mapping below is a specification for the integration phase only.

## Future Odoo integration requirements

`discuss.channel`/`mail.channel` conversations and groups; `mail.message` (messages, notes, record references,
notifications); `mail.followers`; `mail.activity`; `ir.attachment`; record create/write metadata
(`create_uid/date`, `write_uid/date`); `mail.tracking.value` for tracked changes (only on models with field tracking);
access-log metadata for models without chatter; unread state; communication permissions and audience rules. These must
be verified against the customer's installed edition and modules — they are not proven by synthetic fixtures.

## Evidence

`screenshots/spectrum-v2-phase-09-2-final/`:

- `before/` — 6 images from the `db2214a` state (prior-session captures; authentic baseline for the Connect shell,
  Record Pulse and dashboards).
- `after/` — **25 screenshots** + `geometry.json` + `index.json`: Connect inbox, channels, direct messages, mentions,
  activities, following, rail search empty, message-search empty, shared record card, composer, Northstar connect,
  Mehran connect, empty workspace, Pulse Sale order/Invoice × Activity/Conversation/Changes/Files, accountability
  columns, dashboard chart, Northstar dashboard, mobile connect, mobile Record Pulse.
- Geometry checks (desktop ≥1081px): rail 292px, row heights 38px, icon/label horizontal alignment, compact header
  ≤63px, independent scroll (`overflow-y:auto`) for rail and messages, composer inside viewport, no horizontal
  overflow, no clipped controls — **0 issues**. Mobile is verified for overflow/route behaviour; composer is in normal
  page flow on phones (dedicated mobile architecture is Phase 09.3, deliberately not started).

Human visual approval: **unavailable in this environment**; the agent cannot render screenshots. The evidence is
measured, not approved.

## Validation

- `npm run typecheck` ✓
- `npm test -- --run` — **241 tests / 50 files** ✓ (235 preserved + 6 new Connect/accountability tests). A
  worker-start timeout occurred once under load; an isolated rerun passed 241/241 (documented contention).
- `npm run build` ✓ (entry bundle unchanged; Connect stays in the lazy route chunk).
- `npm run smoke:responsive` — 9 viewports × 20 checks ✓
- `npm run smoke:workflows` — 12/12 ✓ (Connect scenario updated to the current “Send mock message” control).
- Phase 08 responsive audit — **0 issues / 11 viewports × 32 routes**.
- Phase 09.1 account-menu alignment capture — 13 screens, 16 menu items, 0 issues.
- Phase 09.2 evidence harness — 25 screens, 0 issues.

## Known limitations

- Before/after evidence is only partially paired: 6 authentic baseline images vs 25 final; two additional Pulse
  states (sales/invoice) have no “before” counterpart because the prior baseline did not include them.
- Connect mobile layout is a stacked responsive presentation pending Phase 09.3.
- Provider-backed mentions aggregation loads messages client-side across the current company's conversations; fine for
  the mock scale, replaced by Odoo search later.
