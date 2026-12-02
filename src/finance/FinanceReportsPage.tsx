import { Link } from "react-router-dom";
import { Button, Skeleton } from "../components/ui/Primitives";
import { FinancePage } from "./FinanceLayout";
import { useFinanceInvoices } from "./useFinanceData";
import { invoiceCustomer, invoiceOutstanding, invoiceTotal, money, recordDate, textValue, downloadCsv } from "./finance-utils";
import { useMemo, useState } from "react";

type GroupBy = "customer" | "status";

const periods = [
  { value: "all", label: "All recorded dates" },
  { value: "2026-11", label: "November 2026" },
  { value: "2026-12", label: "December 2026" },
];

export function FinanceReportsPage() {
  const invoices = useFinanceInvoices();
  const [period, setPeriod] = useState("all");
  const [groupBy, setGroupBy] = useState<GroupBy>("customer");
  const records = invoices.data?.records ?? [];

  const groups = useMemo(() => {
    const filtered = records.filter((record) => period === "all" || textValue(record.values.invoice_date).startsWith(period));
    const map = new Map<string, { label: string; invoiced: number; outstanding: number; count: number }>();
    for (const record of filtered) {
      const label = groupBy === "customer" ? invoiceCustomer(record) : textValue(record.values.status) || "unknown";
      const current = map.get(label) ?? { label, invoiced: 0, outstanding: 0, count: 0 };
      current.invoiced += invoiceTotal(record);
      current.outstanding += invoiceOutstanding(record);
      current.count += 1;
      map.set(label, current);
    }
    return [...map.values()].sort((first, second) => second.outstanding - first.outstanding);
  }, [records, period, groupBy]);

  const totals = groups.reduce((sum, group) => ({
    invoiced: sum.invoiced + group.invoiced,
    outstanding: sum.outstanding + group.outstanding,
    count: sum.count + group.count,
  }), { invoiced: 0, outstanding: 0, count: 0 });
  const max = Math.max(...groups.map((group) => group.outstanding), 1);
  const collectionRate = totals.invoiced > 0 ? ((totals.invoiced - totals.outstanding) / totals.invoiced) * 100 : 0;

  function exportReport() {
    downloadCsv("quanlinx-receivable-report.csv", [
      ["Group", "Invoices", "Invoiced (PKR)", "Outstanding (PKR)", "Collected (PKR)"],
      ...groups.map((group) => [group.label, group.count, group.invoiced, group.outstanding, group.invoiced - group.outstanding]),
      ["Total", totals.count, totals.invoiced, totals.outstanding, totals.invoiced - totals.outstanding],
    ]);
  }

  return (
    <FinancePage
      title="Reporting"
      description="Receivable report built by grouping the existing mock invoice records. No new accounting calculations."
      actions={<Button variant="secondary" onClick={exportReport} disabled={groups.length === 0}>Export CSV</Button>}
    >
      {invoices.isError ? (
        <div className="fin-state" role="alert">
          <strong>Reports are unavailable.</strong>
          <span>{invoices.error instanceof Error ? invoices.error.message : "The mock provider did not return records."}</span>
        </div>
      ) : invoices.isPending ? (
        <div className="fin-loading" aria-label="Loading report">
          <Skeleton className="fin-loading__table" />
        </div>
      ) : (
        <>
          <section className="fin-panel" aria-label="Report controls">
            <div className="fin-panel__body">
              <div className="fin-report-controls">
                <label className="fin-field">
                  <span>Period</span>
                  <select value={period} onChange={(event) => setPeriod(event.target.value)}>
                    {periods.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
                <label className="fin-field">
                  <span>Group by</span>
                  <select value={groupBy} onChange={(event) => setGroupBy(event.target.value as GroupBy)}>
                    <option value="customer">Customer</option>
                    <option value="status">Status</option>
                  </select>
                </label>
                <span className="fin-toolbar__spacer" />
                <Link className="fin-panel__link" to="/finance/invoices">Open invoice ledger</Link>
              </div>
            </div>
          </section>

          <div className="fin-grid">
            <section className="fin-panel" aria-label="Outstanding by group">
              <div className="fin-panel__head">
                <div><h2>Outstanding by {groupBy}</h2><p>Share of mock residual amounts</p></div>
              </div>
              {groups.length === 0 ? (
                <div className="fin-empty">
                  <h3>No records in this period</h3>
                  <p>Choose another period or clear the report filters. No balance is fabricated for empty periods.</p>
                </div>
              ) : (
                <div className="fin-bars">
                  {groups.map((group) => (
                    <div className="fin-bar-row" key={group.label}>
                      <span className="fin-bar-row__label">{group.label}</span>
                      <span className="fin-bar-row__track"><span style={{ width: `${(group.outstanding / max) * 100}%` }} /></span>
                      <span className="fin-bar-row__value">{money(group.outstanding)}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="fin-report-foot">
                <span>Invoiced <strong>{money(totals.invoiced)}</strong></span>
                <span>Outstanding <strong>{money(totals.outstanding)}</strong></span>
                <span>Collection rate <strong>{collectionRate.toFixed(1)}%</strong></span>
                <span>Records <strong>{totals.count}</strong></span>
              </div>
            </section>

            <section className="fin-panel" aria-label="Report detail">
              <div className="fin-panel__head"><div><h2>Detail</h2><p>{groupBy === "customer" ? "Customer" : "Status"} totals</p></div></div>
              <div className="fin-table-wrap">
                <table className="fin-table fin-report-table">
                  <thead>
                    <tr><th>{groupBy}</th><th className="is-numeric">Invoices</th><th className="is-numeric">Invoiced</th><th className="is-numeric">Outstanding</th></tr>
                  </thead>
                  <tbody>
                    {groups.map((group) => (
                      <tr key={group.label}>
                        <td>{groupBy === "status" ? <Link className="fin-ref" to={`/finance/invoices?status=${encodeURIComponent(group.label)}`}>{group.label}</Link> : group.label}</td>
                        <td className="is-numeric">{group.count}</td>
                        <td className="is-numeric">{money(group.invoiced)}</td>
                        <td className="is-numeric">{money(group.outstanding)}</td>
                      </tr>
                    ))}
                    {groups.length === 0 && <tr><td colSpan={4}>No records in the selected period.</td></tr>}
                  </tbody>
                </table>
              </div>
              <p className="fin-panel__note">
                Report values aggregate the mock invoice fields as of the latest recorded date, {recordDate("2026-12-02")}.
                They are not authoritative financial statements.
              </p>
            </section>
          </div>
        </>
      )}
    </FinancePage>
  );
}
