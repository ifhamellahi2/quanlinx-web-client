# Performance Report — Phase 11

All numbers are from the same production build pipeline (Vite 7.3.8) on the same host. Baseline = Phase 10 commit `a702366`; after = `v1.0.0-rc.1` working tree. Browser captures used the installed Playwright Chromium 149 against `vite preview` on `http://127.0.0.1:4173/`. Raw and gzip sizes were measured from `dist/assets` with `zlib` level 9; transfer sizes come from `PerformanceResourceTiming`.

## Build assets

| Asset | Baseline raw | After raw | Change | Baseline gzip | After gzip | Change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Main JS | 954,218 B | 823,779 B | −130,439 B (−13.7%) | 277,465 B | 243,917 B | −33,548 B (−12.1%) |
| Main CSS | 128,606 B | 99,604 B | −29,002 B (−22.6%) | 23,357 B | 19,090 B | −4,267 B (−18.3%) |
| All JS (31 → 35 chunks) | 1,243,872 B | 1,245,003 B | +1,131 B (+0.1%) | 372,023 B | 374,502 B | +2,479 B (+0.7%) |
| Fonts | 266,452 B | 266,452 B | unchanged | 266,688 B | 266,688 B | unchanged |

The main bundle shrank; total JS stayed flat because `EngineModelPage` (+64,827 B raw), its CSS (+31,128 B), `ContactsPage`, `ContactFormPage` and `AdministrationEngineProvider` are now separate lazy chunks. The small total increase comes from the session/company validation and guarded storage code. No dependency was added or removed, and no feature was removed.

## Bundle composition (Rollup rendered bytes, main chunk)

| Group | Baseline | After |
| --- | ---: | ---: |
| `pkg:react-dom` | 653,739 | 653,739 |
| `pkg:zod` | 273,904 | 273,904 |
| `pkg:@tanstack/query-core` | 127,964 | 127,964 |
| `src:engine/views` | 93,958 | moved to lazy `EngineModelPage` |
| `pkg:react-router` | 89,599 | 89,599 |
| `src:engine/widgets` | 52,806 | moved to lazy `EngineModelPage` |
| `pkg:@radix-ui/react-select` | 47,988 | 47,988 |
| `src:settings/metadata.ts` | 45,472 | 45,362 |
| `src/administration/engine.ts` | 41,528 | moved to lazy `AdministrationEngineProvider` |
| `src/engine/demo-catalog.ts` | 37,853 | 37,745 |
| `pkg:@hugeicons/core-free-icons` | 35,244 | 35,244 |
| `src:providers/mock` | 35,037 | 35,829 |

This confirms the reduction is route-level code splitting, not hidden cost: the largest dependencies are unchanged and the moved code still ships on the routes that need it.

## Browser network (cold cache, 1440×900)

| Route | Metric | Baseline | After | Change |
| --- | --- | ---: | ---: | ---: |
| `/auth/sign-in` | JS transferred | 278,302 B | 244,611 B | −33,691 B (−12.1%) |
| `/auth/sign-in` | CSS transferred | 23,901 B | 19,531 B | −4,370 B (−18.3%) |
| `/auth/sign-in` | route chunk | 3,592 B | 3,592 B | unchanged |
| `/` (dashboard) | JS transferred | 278,302 B | 244,611 B | −33,691 B (−12.1%) |
| `/` (dashboard) | CSS transferred | 23,901 B | 19,531 B | −4,370 B (−18.3%) |
| `/` (dashboard) | route chunk | 3,606 B | 3,607 B | +1 B (hash change) |

Captured response counts were 4 → 6 on auth and 5 → 7 on dashboard; the later captures included two variable font requests that the earlier capture did not record. All responses were gzip encoded.

## Throttled cold load (150 ms latency, 200 kB/s down, 100 kB/s up, 4× CPU)

| Metric | Baseline (one capture) | After (median of 3 steady-state runs) |
| --- | ---: | ---: |
| DOMContentLoaded / load | 3,740 ms | 2,505 ms (range 2,498–2,631) |
| First Contentful Paint | 4,932 ms | 3,256 ms (range 3,196–3,380) |
| Wall (including 1,500 ms settle) | 5,282 ms | 4,051 ms (range 4,039–4,168) |

Earlier after-runs taken while other builds and screenshots were active measured 7,363 ms and 8,398 ms wall, with FCP absent from the paint buffer. Those are host-contention outliers, not a code regression; the steady-state runs and the smaller transfer bytes are the comparable measurements. Timing numbers should be read as environment-sensitive.

## Thresholds and warnings

- `vite.config.ts` has no custom warning thresholds and none were added.
- The stock Vite advisory for the main chunk above 500 kB uncompressed is still emitted. `react-dom-client.production.js` alone renders ~645 kB, so the target is unreachable with the current stack without dropping or rewriting core dependencies.
- The ~150 kB gzip initial-JS target is likewise unreachable without removing React, Router, Query or Zod. These limits are recorded in `docs/known-limitations.md` rather than hidden.
- The two pre-existing Zod Rollup comment annotations remain unchanged.

## Validation

`npm run typecheck`, `npm test -- --run` (190 tests), `npm run build`, `npm run smoke:responsive` and `npm run smoke:workflows` all passed after the optimization. See `docs/phase-11.md`.
