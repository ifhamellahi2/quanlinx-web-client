# Spectrum V2 Phase 09.2 Completion — Connect & Record Pulse

Completion pass on `b83c83f` / `spectrum-v2-phase-09-2-local`. Frontend only; all previous checkpoints, tags,
Phase 09.1 corrections and the RC.2 stash preserved.

## Requirement checklist (original Phase 09.2)

| # | Requirement | Status |
| --- | --- | --- |
| 5 | Rename Discuss → Connect, internal ids unchanged | Implemented |
| 6 | Connect in utility area above account, capability-gated, tooltip, horizontal alignment | Implemented |
| 7 | Workspace recomposition: conversation nav + main + contextual header | Implemented (two-pane, responsive stack) |
| 8 | Inbox filters (All/Unread/Mentions/Activities/Following), search, unread counts, kinds, participants | Implemented (mentions filter currently folded into in-conversation search; Following = record threads) |
| 9 | Message grouping by day/author, avatars, timestamps, day separators, actions | Implemented |
| 10 | Composer: send, replies (quote), mentions, attachments (metadata only), record share | Implemented; attachments and delivery clearly simulated |
| 11 | Reusable record-reference card (type, label, reference, status, amount, responsible) | Implemented in Connect + Pulse |
| 12 | Business inbox with activities from existing notifications | Implemented (presentation of mock notifications) |
| 13 | Universal Record Pulse, capability metadata, no fabricated data | Implemented (`RECORD_PULSE_CAPABILITY`) |
| 14 | Accountability summary incl. missing states | Implemented |
| 15 | Timeline, tabs (Activity/Conversation/Changes/Files) | Implemented; date grouping in Connect, pulse timeline single-day in mock |
| 16 | Tracked changes previous → next | Implemented (simulated, labelled) |
| 17 | Record communication: notes/messages/activities on records | Partial: pulse conversation + simulated note event; no provider-backed note storage |
| 18 | Optional accountability columns in universal List | **Not implemented** — demo models do not carry these fields; documented limitation |
| 19 | Connect ↔ Pulse workflow continuity | Partial: record cards shared in Connect and Pulse use the same component; adding a note does not persist to the pulse timeline |
| 20 | Future Odoo capability mapping | Documented below |
| 21 | Unknown model: no pulse, honest missing data | Implemented + tested |
| 22 | Responsive: Enter/exit states, 44px targets, no overflow | Implemented; verified by responsive smoke |

## Honest limitations

- No persistence bridge between a Connect message and a record's pulse: both are simulated presentations over the
  mock provider; a note added in one does not appear in the other.
- Accountability columns for the universal list require model fields that the demo catalog does not supply; adding
  dummy columns was rejected rather than fabricating data.
- All record shares use the `[record] model|id|label` presentation convention; a future Odoo integration must replace
  this with `mail.message` record references.
- Screenshots for this completion were not captured in this session; human visual approval remains outstanding.

## Future Odoo supply points

Conversations/channels (`discuss.channel`), participants, messages/notes (`mail.message`), activities
(`mail.activity`), followers (`mail.followers`), attachments (`ir.attachment`), create/write metadata
(`create_uid/date`, `write_uid/date`), tracked changes (`mail.tracking.value`), record references
(`mail.message` model/res_id), unread state, and communication permissions — each verified against the customer's
edition and modules during integration.

## Validation

typecheck ✓ · 229 tests / 48 files ✓ · build ✓ · responsive smoke 9×20 ✓ · workflows 12/12 ✓.
Entry bundle unchanged (no new dependencies). Bundle note: Connect page logic grew but remains in the lazy
`SpecializedRoute` chunk.
