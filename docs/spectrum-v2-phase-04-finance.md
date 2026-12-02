# Spectrum V2 Phase 04 — Dashboard and financial presentation

Status: **complete for review**. This is a frontend-only dashboard and finance presentation pass over the existing mock application. Providers, workflows, routes outside finance, and the Phase 01–03 shell keep their prior behavior.

## Scope honored

- React and TypeScript only. No backend, database, accounting engine, posting logic, payment processing, tax infrastructure, live Odoo integration, or Odoo core change.
- Existing mock providers, typed engine contracts, metadata catalog, settings/application-center/administration demos, tests, and workflows A–L are preserved.
- Financial presentation is separated from data access. Reusable presentation components receive mock records as props; no demo records are hardcoded inside them.
- Legacy `/pending/invoices`, `/pending/bills`, and `/pending/reports` links redirect to their finance equivalents. `/pending/sales`, `/pending/purchases`, and other non-finance pending routes are untouched.
- Nothing was pushed, published, or deployed.

## Dashboard

`src/pages/DashboardPage.tsx` and `src/pages/dashboard-v2.css` replace the previous dashboard composition without changing the provider contract.

- Compact page header with workspace/period context, the period selector, and one primary action.
- A single financial summary: revenue, expenses, and net profit as period totals, separated from outstanding receivables, overdue value, sales orders, and inventory/approval counts.
- Comparison copy is semantic: favorable/unfavorable tone respects whether a lower value is better (expenses, payables, receivables, inventory), and zero-change metrics say "need your review" instead of inventing a trend.
- All money uses tabular numerals and `Intl` en-PK grouping. Percentage changes are shown only where the mock provider supplies a comparison.
- The revenue panel uses the approved Spectrum dot-matrix chart (`src/components/charts/SpectrumDotMatrixChart.tsx`).
- Existing test anchors are intact: heading `Business overview`, `PKR 1.47M`, period option `This week · PKR`, `Preview INV-2026-84` opening the `Transaction preview` dialog with `Mehran Trading Demo`, and `5 dashboard widgets available`.

### Dot-matrix chart

- One dot is a fixed, labelled money amount derived from a 1/2/5 × 10ⁿ "nice" unit; dot counts encode quantity, not a normalised decorative height.
- Exact values sit below each column; the accessible `role="img"` summary lists every exact value, the scale maximum, and the per-dot unit.
- Tooltips repeat the exact value, and a caption states when dot counts are rounded to the nearest unit.
- The chart has a labelled scale, exact values under each column, and a compact layout, so it stays readable at 320 px without horizontal overflow.

## Finance destination hierarchy

A local tab strip (`FinanceNav` in `src/finance/FinanceLayout.tsx`) is shown only on finance pages. There is no second permanent global sidebar.

| Destination | Route | Presentation |
| --- | --- | --- |
| Overview | `/finance` | Financial summary, recent invoices, recent transactions, explicit vendor-bill/payment empty states |
| Customer invoices | `/finance/invoices` | Stripe-inspired ledger with search, status filter, sorting, pagination, density, CSV export |
| New invoice | `/finance/invoices/new` | Presentation-only composition with header, lines, totals, notes, and preview |
| Invoice detail | `/finance/invoices/:recordId` | Read-first record summary, facts, line-availability note, related records, document preview |
| Vendor bills | `/finance/bills` | Explicit unsupported state; no fabricated payable balance |
| Payments | `/finance/payments` | Explicit unsupported state; points to simulated reconciliation |
| Transactions | `/finance/transactions` | Same ledger presentation over synthetic transaction records |
| Bank reconciliation | `/work/reconciliation` | Existing simulated workflow, wrapped in the finance presentation frame |
| Reporting | `/finance/reports` | Receivable grouping by customer or status, period filter, CSV export |

Catalog paths in `src/applications/catalog.ts` and dashboard metric/activity paths in `src/providers/mock/mock-provider.ts` now point at these destinations.

## Financial transaction list

`src/finance/FinanceLedgerTable.tsx`

- Columns: reference, party, type, invoice date, due date, amount, currency, outstanding, status, action.
- Numeric columns are right-aligned with `font-variant-numeric: tabular-nums`.
- Status uses the shared badge tones and adds a "Past due" sub-label when applicable.
- Sorting is per column with `aria-sort`; search, status filtering, page size 8, previous/next pagination, and comfortable/compact density are preserved.
- Empty search results and empty datasets are separate states. CSV export writes only the filtered rows.
- Below 860 px the table becomes labelled card rows (`display: block`, hidden `thead`, `data-label` cells) rather than shrinking the desktop table.

## Invoice composition and detail

`src/finance/FinanceInvoiceCompositionPage.tsx`

- Header fields: customer, invoice date, due date, reference, status, currency.
- Line editor is explicitly marked presentation-only. Quantity, unit price, discount percent, and tax percent are calculated in the browser for the preview and totals only.
- Saving creates a mock `account.move` header via the existing engine provider. Only total and outstanding are written; discounts, tax, and line items are not stored and no tax is calculated.
- One primary action per context: `Save draft` in the page and preview; `Preview` is secondary.

`src/finance/FinanceInvoiceDetailPage.tsx`

- Read-first summary with status, party, reference, amount, outstanding, and dates.
- Line items are shown as an unavailable state with a short factual note that the mock record stores totals only.
- Related records and document preview link only to supported mock data. `Preview document` opens the `Invoice preview` dialog; `Export mock PDF` is a toast-only simulation.
- No technical explanation panels or drawers are used.

## Reconciliation and reports

- Reconciliation keeps workflow E behavior: journal selection, statement line, suggested candidate, `Record mock match`, `Confirm`, and the `Confirmed` state. Presentation is wrapped in `.finance-reconciliation` with the finance tab strip and the same mock disclosure.
- Reporting aggregates existing mock invoice fields only. Period and group-by filters, outstanding bars, detail table, totals, collection rate, and CSV export are presentation aggregations, not authoritative statements. Empty periods show an explicit empty state instead of a zero balance.
- Vendor bills and payments pages explicitly state that the mock dataset does not support them.

## Visual system

- Warm V2 palette (`--v2-canvas`, `--v2-paper`, `--v2-border`, `--v2-text`, `--v2-secondary`) with the Phase 01 design tokens.
- Space Grotesk for headings, Inter for body and numbers; Hugeicons remain in the shell navigation.
- Thin 1 px borders, restrained hierarchy, no oversized hero cards, decorative icon containers, heavy shadows, gradients, or random accent colors.
- Status is communicated by badge tone plus text, never color alone.
- Breakpoints: 1180 px dashboard reflow, 1080 px finance grid collapse, 860 px table-to-card rows, 820/600 px header and summary stacking, 380 px compact controls.

## Verification

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass |
| `npm test -- --run` | Pass — 44 files, 204 tests (baseline 43 files / 200 tests plus 4 Phase 04 finance tests) |
| `npm run build` | Pass (existing Vite chunk-size warning only) |
| `npm run smoke:responsive` | Pass — 9 viewports × 12 checks; includes `/`, `/finance`, `/finance/invoices`, `/finance/invoices/new`, `/finance/reports`, `/work/reconciliation`, data views, apps, settings, POS |
| `npm run smoke:workflows` | Pass — 12/12 workflows A–L |
| `npm run capture:finance` | Pass — 19 screenshots, zero automated issues |

Viewports exercised by `smoke:responsive`: 320×640, 375×812, 390×844, 430×932, 768×1024, 1024×768, 1280×800, 1440×900, 1920×1080. The smoke asserts no document overflow, no page/console/HTTP errors, and the expected heading on every route.

`capture:finance` additionally checks, at every captured page: required fonts loaded, zero horizontal overflow, no clipped page elements, right-aligned tabular numeric cells, demo disclosure present, header alignment, 30–38 px control heights, and WCAG contrast ratios of at least 4.5:1 for headings, secondary copy, table cells, and finance navigation.

### Phase 04 regression tests

`src/finance/finance.test.tsx` adds four tests:

1. PKR standard and compact formatting.
2. Invoice listing and status filtering, including finance navigation.
3. Presentation-only draft composition and save.
4. Read-first invoice detail and document preview content.

## Screenshot evidence

`screenshots/spectrum-v2-phase-04-finance/` (19 PNGs plus `metrics.json`):

| File | State |
| --- | --- |
| `1440x900-dashboard.png` | Desktop dashboard |
| `1280x800-dashboard.png` | Laptop dashboard |
| `390x844-mobile-dashboard.png` | Mobile dashboard |
| `1440x900-finance-overview.png` | Desktop finance overview |
| `1024x768-finance-overview.png` | Tablet finance overview |
| `1440x900-transaction-list.png` | Invoice ledger |
| `1280x800-transaction-list.png` | Laptop transaction ledger |
| `1440x900-empty-invoices.png` | Empty search result |
| `1440x900-loading-invoices.png` | Loading skeleton |
| `1440x900-record-details.png` | Invoice detail |
| `1440x900-record-error.png` | Missing-record error |
| `1440x900-new-invoice.png` | Empty invoice composition |
| `1440x900-populated-invoice.png` | Populated composition with preview |
| `1440x900-invoice-preview.png` | Invoice document preview |
| `1440x900-reconciliation.png` | Bank reconciliation |
| `768x1024-reconciliation.png` | Tablet reconciliation |
| `1440x900-reporting.png` | Receivable reporting |
| `390x844-mobile-financial-records.png` | Mobile invoice cards |
| `390x844-mobile-invoice-composition.png` | Mobile invoice composition |

The loading frame is a genuine skeleton state, captured after in-app navigation with CPU throttling and CDP debugger pause so the provider does not resolve before the screenshot. `metrics.json` holds the measured values for each capture.

## Limitations

- **Human visual sign-off is still required.** The screenshots exist on disk and automated DOM/contrast/overflow checks pass, but no human visual inspection was available. DOM measurements are not visual approval.
- Only installed Chromium was available; Firefox, WebKit, and physical devices were not tested.
- The loading screenshot uses artificial CPU throttling and a debugger pause; it does not measure real-world load performance.
- Vendor bills and payments remain unsupported by the mock dataset. Their pages intentionally show empty states rather than fabricated balances.
- `account.move` still has no stored line items. Invoice line items, discounts, and tax in the composition page are presentation-only and are not persisted.
- Reconciliation remains simulated; no accounting entry, settlement, or external payment is created.
- Reporting totals aggregate mock fields; they are not authoritative financial statements.
- Dashboard widgets, search, notifications, and workspace switching remain mock-provider behavior.
