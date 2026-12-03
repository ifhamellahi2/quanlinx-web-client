# Release Operations — Update, Rollback and Odoo Acceptance

This is the operational handbook for the published QuanLinx Spectrum V2.0 frontend. It assumes the
repository is the sanitized publication repository (no marketing website, no development history outside the
approved release).

## 1. What a release is

A release is a **static frontend build** (`npm run build` → `dist/`) plus this repository at a tagged commit. It
contains no backend and never writes to an Odoo database. Deploying or rolling back the frontend cannot change
Odoo data, schema or modules.

## 2. Existing Odoo database preservation

- QuanLinx does not create, migrate, seed or alter Odoo databases. Database backups, module upgrades and schema
  changes remain the customer's Odoo responsibility.
- Never run SQL, `odoo-bin` migrations or module installs as part of a frontend release.
- Integration adapters (future) must be read/write through normal Odoo APIs only, with the customer's permissions
  and their own backups in place.
- Rollback of the frontend has no database rollback requirement. Roll back Odoo only through the customer's normal
  Odoo backup/restore procedure, independently of this repository.

## 3. Odoo integration acceptance checklist

Complete this on the customer's instance before calling an integration accepted. Nothing in this repository proves
compatibility on its own.

| # | Check | Evidence |
| --- | --- | --- |
| 1 | Edition/version and installed modules recorded (`base`, `web`, `contacts`, `mail`, `sale`, `purchase`, `account`, `stock`, `mrp`, plus `discuss` if Connect is offered) | Discovery log |
| 2 | Authentication method works (session/API), no credentials stored in the frontend | Review |
| 3 | User’s allowed companies/currencies/timezones verified | Screenshots |
| 4 | Model/field metadata (`fields_get`/views) mapped without fabricated fields | Adapter tests |
| 5 | List/Form/Kanban/Calendar/Graph/Pivot/Activity render from real metadata | Walkthrough |
| 6 | Access rights: restricted users see errors/empty states, not invented data | Restricted-user test |
| 7 | Chatter capability detected per model; no chatter shown where absent | Model matrix |
| 8 | Tracked changes only from `tracking=True` fields; no invented history | Sample records |
| 9 | Connect: channels/messages/notes/unread behave with real `discuss`/`mail` data, audiences respected | Walkthrough |
| 10 | Record Pulse: identity from `res.users`, attachments from `ir.attachment`, activities from `mail.activity` | Walkthrough |
| 11 | Attachments/metadata honest (no fake uploads) | Review |
| 12 | Demo/simulation labels removed only where real functionality exists | Review |
| 13 | Responsive smoke and workflow smoke pass against the adapter build | CI output |
| 14 | Database backup taken by the customer before go-live | Customer confirmation |

If any item is unsupported on the target edition, mark it **unsupported** in the capability matrix — do not fake it.

## 4. Update workflow (development → publication)

The original development workspace contains unsanitized history (it once included the separate marketing website).
Never merge or push those branches directly.

1. Develop and validate in the original workspace (`feature/spectrum-v2`), preserving tests and phase tags.
2. Create an approved release commit and tag there (for example `spectrum-v2.0.0-rc.2`).
3. Export a **clean snapshot** or re-run the filtering procedure on a disposable clone:
   - Clone the approved release branch.
   - `git filter-repo --path quanlinx-website --invert-paths --force`
   - Delete `refs/original`, expire reflogs, `git gc --prune=now`.
   - Verify `git log --all -- quanlinx-website` and `git rev-list --objects --all | grep -i quanlinx-website` are
     both empty.
4. Verify the sanitized tree equals the approved release tree (`git rev-parse <tag>^{tree}` on both sides).
5. Push only the approved branch and tag with explicit refspecs (see the Phase 10 report). Never `--mirror`,
   `--all`, `--tags` or force-push to `main`.
6. Verify from a fresh GitHub clone and re-run the acceptance checks.

Guard against regression: `quanlinx-website/` stays ignored; stage explicit paths only; run the pre-publication
verification commands before every release.

## 5. Version mapping

| Kind | Example | Meaning |
| --- | --- | --- |
| Phase checkpoints | `spectrum-v2-phase-09-3-local` | Internal development milestones (local workspace only) |
| Publication tags | `spectrum-v2.0.0-rc.1` | Approved release published here |
| Patch releases | `spectrum-v2.0.0-rc.2`, `spectrum-v2.0.0` | Incremental, sanitized snapshots |
| `package.json` version | `1.0.0-rc.2` | Legwork version; align with the release label when the owner decides |

Customers and the receiving integration agent should pin an approved publication tag, not a moving branch.

## 6. Rollback

1. Redeploy the previous approved release tag’s build (or revert static hosting to the previous artifact).
2. No database action is required or permitted.
3. Record the incident and the tag pair (failed → restored) in the release notes.
4. Fix forward in the development workspace, then repeat the sanitized publication workflow; do not force-push
   `main` to overwrite history.

## 7. Known limitations

- No live Odoo integration, backend, messaging, payments, stock movement or accounting is included.
- Human visual approval of frontends cannot be provided by an automated agent.
- Firefox/WebKit and physical-device testing remain outstanding unless the customer verifies them.
- Capability and limitation details: `docs/spectrum-v2-frontend-capability-matrix.md`,
  `docs/spectrum-v2-known-limitations.md`, `ODOO-INTEGRATION.md`.
