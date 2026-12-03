# Spectrum V2 — Performance Report (Phase 09)

All sizes are minified and raw unless marked gzip. Conditions: `npm run build` (vite 7 + rollup), Node 24,
Windows, repeated runs produced identical hashes for identical sources.

## Baseline

| Artifact | Raw | Gzip |
| --- | --- | --- |
| Entry `index-*.js` | 854.8 kB | 254.5 kB |
| Entry CSS `index-*.css` | 167.6 kB | ~29 kB |
| Lazy JS chunks | 51 chunks, 1,357.9 kB total | — |
| Largest lazy chunk | EngineModelPage 64.1 kB | — |

Cold-load was not measured with a profiler in this environment; the transfer-relevant numbers above are the
recorded measurements. Layout-shift was not instrumented.

## What occupies the entry chunk

The entry contains, by design: React 19 + ReactDOM, react-router 7, TanStack Query, the Radix suite used by the
shell, the full V2 shell (`AppShell`), and — dominantly for this demo — the **entire simulated backend**: the mock
provider (39.5 kB source) wiring the engine demo catalog (44.4 kB source, every model/field/view), settings,
applications, administration and specialized providers, plus the specialized metadata schema parser (zod). Route
pages, universal views, finance, settings UI, auth and specialized pages are all lazy chunks and are not in the
entry.

## Investigated and rejected

1. **Lazy `/work/*` route.** Implemented and measured: entry JS grew 854.8 → 863.7 kB (+ a 12.45 kB chunk) because
   the mock provider layer already imports `specialized/navigation` → `specialized/metadata` → zod, so the split
   only duplicated code. Entry CSS did drop 167.6 → 153.8 kB, but net initial transfer got worse and the change was
   reverted. Removing the zod parser from `specialized/schema.ts` (hand-rolled validation) or making the mock
   provider lazy would be required for a real reduction — both touch the demo backend layer that a live-Odoo
   integration will replace wholesale.
2. **Vendor chunk splitting.** Splits the file without reducing initial transfer; rejected per the phase rule
   against arbitrary splitting that worsens loading.
3. **Unused dependencies.** `@tanstack/react-table` has no imports in `src` and is not bundled — no size impact;
   removal deferred to dependency hygiene outside this phase. `react-hook-form`, `@hookform/resolvers` and
   `zod` are used only by lazy routes/schemas (zod partially in the entry as described).
4. **Warning threshold.** Not raised; the advisory stays visible and honest.

## Result

- **Target of a <500 kB raw entry: not met.** The honest decomposition: ~130 kB React/ReactDOM, ~120–180 kB Radix
  and router/runtime, ~250–300 kB simulated backend catalogs and providers, remainder shell/UI. In a real
  deployment the simulated backend is replaced by thin Odoo REST providers, and the entry would drop far below the
  target without any frontend change.
- What Phase 09 did protect: the per-route lazy-loading boundaries (51 chunks), the removal of the duplicate
  `engine.css` chunk from Phase 08, and self-hosted fonts loaded once.

## Flaky tests (§17)

Timeout/worker-spawn failures appeared only while the preview server and capture browsers ran concurrently with
Vitest forks; three isolated full runs of the final build passed everything (222/222, 224/224 twice). No timing
assertions exist in the suite; each suite resets its own state. Classification: machine resource contention — an
operational constraint, not a product defect. Do not run the browser harnesses and the unit suite simultaneously
when validating.
