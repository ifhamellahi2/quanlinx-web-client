# AGENTS.md — QuanLinx Web Client

Instructions for the OpenCode agent(s) working in this repository. Read this before changing code. For Odoo
integration, also read `ODOO-INTEGRATION.md`.

## What this project is

QuanLinx Spectrum V2.0 is a **frontend-only** React 19 + TypeScript workspace for Odoo Community. All data comes
from browser-local mock providers. There is no backend, database, Odoo connection, messaging server, payment or
inventory engine. Do not add them without an explicit owner instruction and a separate phase.

The design system is Spectrum V2: warm neutrals, Space Grotesk headings, Inter UI text, Hugeicons Stroke Rounded
icons, functional accents, thin borders and restrained hierarchy. Do not introduce another design system.

## Non-negotiable constraints

1. **Do not modify or track `quanlinx-website/`.** It is an independent marketing project, ignored by this
   repository. Never use `git add -A` / `git add .`; stage explicit ERP paths only.
2. **No backend, no live Odoo, no new business engines.** Provider contracts are the integration seam.
3. **Preserve metadata-driven architecture.** Renderers resolve from metadata, not application names. Unknown
   metadata must stay discoverable (`UnsupportedInterfacePage`, unsupported widget fallbacks).
4. **Preserve tests.** `npm test -- --run` must stay green. Do not weaken assertions to pass. Add tests for new
   behaviour.
5. **Human visual approval cannot be claimed by an agent.** Screenshots/DOM measurements are evidence only.
6. Use browser-local mock state only; never put secrets, tokens or personal data in code or fixtures.

## Commands

```bash
npm install
npm run typecheck
npm test -- --run
npm run build
npm run preview                 # for browser harnesses (127.0.0.1:4173)
npm run smoke:responsive        # 9 viewports × 20 routes
npm run smoke:workflows         # 12 workflows A–L
```

Run browser harnesses and the unit suite **separately**; parallel runs cause documented worker timeouts under load.
If a worker-timeout flake occurs, rerun isolated before investigating.

Node 20+ (verified Node 24). Playwright Chromium is installed at `%LOCALAPPDATA%\ms-playwright`; scripts auto-detect
it or accept `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.

## Repository map

| Path | Responsibility |
| --- | --- |
| `src/providers/contracts.ts` | Root provider contracts (`QuanLinxProviders`) — the Odoo integration seam |
| `src/providers/mock/mock-provider.ts` | Composes mock providers; demo auth constants |
| `src/engine/contracts.ts` | Model/field/view/record contracts and `EngineDataProvider` |
| `src/engine/metadata-schema.ts` | Zod validation of metadata, safe unsupported fallback |
| `src/engine/views/` | Universal List/Form/Kanban/Calendar/Graph/Pivot/Activity renderers |
| `src/engine/fields/`, `src/engine/widgets/` | Field control + widget registry (registered by metadata key) |
| `src/engine/mock-provider.ts`, `demo-catalog.ts` | Synthetic models/records/permissions |
| `src/specialized/registry.ts`, `loaders.ts`, `metadata.ts` | Specialized layout registry and interface catalog |
| `src/specialized/pages/` | POS, barcode, manufacturing, reconciliation, Connect (`DiscussWorkspacePage`), planning, documents, import/export, previews, customization |
| `src/specialized/components/RecordPulse.tsx` | Universal record accountability/communication UI |
| `src/specialized/identity.ts` | Human identity resolution from the authorized user directory |
| `src/layouts/AppShell.tsx` | Sidebar, topbar, command palette, mobile Home/Apps/Connect/You bar, account sheet |
| `src/pages/AppsLauncherPage.tsx` | Dynamic metadata-driven application launcher (`/apps/launcher`) |
| `src/settings/` | Settings metadata, provider, draft protection, Settings Center |
| `src/administration/` | Users/roles/permissions/security/audit presentation (mock) |
| `src/finance/` | Finance pages and reusable `ReportView`/`ReportTable` |
| `src/components/ui/` | `Layout.tsx` primitives, `Primitives.tsx`, `Icon.tsx`, dot chart |
| `src/responsive/` | Shared touch layer, `useCompactViewport`, responsive CSS |
| `src/spectrum/` | V2 tokens and CSS (`layout.css`, `v2.css`, `auth-v2.css`) |
| `docs/` | Phase records, capability matrix, limitations, accessibility, performance |
| `scripts/` | Smoke, audit and screenshot-evidence harnesses |
| `screenshots/` | Phase evidence (desktop/tablet/mobile) |

## How rendering works

- **Route → specialized interface:** `/work/*` resolves a definition from `src/specialized/metadata.ts`; the renderer
  is chosen by exact interface loader first, then by `layoutType` (`registry.resolveRenderer`). If none exists,
  `UnsupportedInterfacePage` shows the preserved metadata.
- **Universal records:** `/data/:modelId` uses `EngineModelPage` + `UniversalViewRenderer`, which resolves by
  `view.type`; fields render through the widget registry.
- **Availability:** applications, features and permissions are checked per company in
  `src/specialized/provider.ts`; never bypass them for convenience.
- **Connect** is capability-gated on the installed/authorized `discuss` application. Internal ids use `discuss`; the
  customer-facing name is **Connect**.
- **Record Pulse** is capability-driven via `RECORD_PULSE_CAPABILITY` in `src/specialized/pulse.ts`; models without
  capability render nothing. Do not hardcode it to specific applications.

## Conventions

- Metadata before code: add applications/models/views/fields/settings through metadata; avoid new per-app pages.
- Shared primitives before custom CSS: `Layout.tsx` for headers/panels/splits/rows, `Primitives.tsx` for controls.
  CSS belongs in the owning stylesheet; use V2 tokens (`var(--v2-*)`).
- Keep role/company scoping: providers receive `companyId` and `role`; filter by company in mock state.
- Mock persistence keys are versioned (`quanlinx.*.v1`) and read lazily; scope data by company.
- Mobile/tablet: use `useCompactViewport()` (≤899px) for intentional single-pane flows; `Layout.tsx` breakpoints and
  the shared touch layer provide 44px targets. Do not simply shrink desktop layouts.
- Formatting: use `engine/format.ts` (`formatFieldValue`, `formatMoney`) and `identity.ts` for names; never render
  raw objects or technical ids when a display value exists.
- Keep lazy routes lazy; do not add dependencies for a few lines.

## Testing pattern

Most UI tests render with:

```tsx
<AppProviders>
  <AuthSessionProvider>
    <WorkspaceProvider>
      <MemoryRouter>{ui}</MemoryRouter>
    </WorkspaceProvider>
  </AuthSessionProvider>
</AppProviders>
```

Seed `localStorage` before render for app installs/features; reset provider state (`resetSpecializedState`,
`resetApplicationState`, `queryClient.clear`) in `beforeEach`. `src/test/setup.ts` polyfills Radix-related DOM APIs
for jsdom.

For visual/geometry checks, extend the existing scripts rather than writing new ad-hoc browsers:

- `scripts/responsive-smoke.mjs`, `scripts/workflow-smoke.mjs`
- `scripts/spectrum-v2-phase-08-audit.mjs` (overflow/touch/typography sweep)
- `scripts/spectrum-v2-phase-09-3-evidence.mjs before|after` (screenshots + geometry)
- `scripts/spectrum-v2-connect-polish-evidence.mjs`

## Known pitfalls

- Route CSS chunks load after the main stylesheet; a same-specificity global rule may lose to a component chunk. Fix
  in the owning component stylesheet or raise specificity deliberately.
- Do not bulk-rewrite source files with PowerShell `Get-Content | Set-Content`; earlier sessions introduced encoding
  corruption that way. Use the file tools or explicit UTF-8 read/write.
- Vite reports a pre-existing >500 kB entry-chunk advisory; it is the simulated backend. Do not raise the warning
  threshold to hide it.
- Sticky/fixed mobile elements must respect `env(safe-area-inset-*)` and the bottom navigation height.

## Adding capabilities

- **New application/model/view:** add catalog + engine metadata; renderers pick it up. No dedicated page.
- **New specialized layout:** register it in `loaders.ts` (`registerLayout`) and add the interface metadata; routes
  and fallbacks are automatic.
- **New widget:** register in `src/engine/widgets/` by metadata key; unknown keys must keep the fallback.
- **New settings:** add settings metadata; the Settings Center renders automatically.
- **New communication feature:** extend the provider contracts (messages/notes/channels) and reuse Connect/Record
  Pulse components; do not build a second messaging stack.

## Git and releases

- Branch convention: `feature/spectrum-v2` for work; phase tags `spectrum-v2-phase-XX-local`.
- Stage explicit paths only (never `git add -A`).
- Do not rewrite local history or delete tags/stashes unless the owner explicitly approves.
- Publication requires the filtered-clone procedure in the Phase 10 report because an earlier commit contains
  `quanlinx-website/`; never publish this branch's raw history.

## For Odoo integration

Start with `ODOO-INTEGRATION.md`. The integration should implement the existing provider contracts (auth, users,
companies, navigation/applications, engine models/records, settings, administration, specialized workspace,
notifications) and keep every UI component unchanged. Verify module availability and permissions against the
customer's installation; never claim compatibility from synthetic fixtures.
