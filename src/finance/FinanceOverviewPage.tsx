import { Link } from "react-router-dom";
import { Badge, Skeleton } from "../components/ui/Primitives";
import { FinancePage } from "./FinanceLayout";
import { useFinanceDashboard, useFinanceInvoices } from "./useFinanceData";
import {
  hasOverdue,
  invoiceCustomer,
  invoiceOutstanding,
  invoiceStatusLabel,
  invoiceStatusTone,
  money,
  recordDate,
  textValue,
} from "./finance-utils";

function Loading() {
  return (
    <div className="fin-page" aria-label="Loading finance overview">
      <div className="fin-loading">
        <Skeleton />
        <div className="fin-loading__row"><Skeleton /><Skeleton /><Skeleton /></div>
        <Skeleton className="fin-loading__table" />
      </div>
    </div>
  );
}

export function FinanceOverviewPage() {
  const dashboard = useFinanceDashboard();
  const invoices = useFinanceInvoices();

  if (dashboard.isPending && invoices.isPending) return <Loading />;

  const records = invoices.data?.records ?? [];
  const outstanding = records.reduce((sum, record) => sum + invoiceOutstanding(record), 0);
  const overdue = records.filter(hasOverdue).reduce((sum, record) => sum + invoiceOutstanding(record), 0);
  const paid = records.filter((record) => textValue(record.values.status) === "paid").length;
  const recent = records.slice(0, 5);
  const transactions = dashboard.data?.transactions.slice(0, 5) ?? [];

  return (
    <FinancePage
      title="Finance overview"
      description="Receivables, invoices and recent financial activity for the active demonstration company."
      actions={<Link className="button button--primary" to="/finance/invoices/new">New invoice</Link>}
    >
      <section className="fin-summary" aria-label="Financial summary">
        <div className="fin-summary__primary">
          <div className="fin-summary__item">
            <span>Revenue</span>
            <strong>{money(dashboard.data?.revenue ?? 0, true)}</strong>
            <small>Mock period total · this month</small>
          </div>
          <div className="fin-summary__item">
            <span>Expenses</span>
            <strong>{money(dashboard.data?.expenses ?? 0, true)}</strong>
            <small>Illustrative category totals</small>
          </div>
          <div className="fin-summary__item">
            <span>Net profit</span>
            <strong>{money(dashboard.data?.netProfit ?? 0, true)}</strong>
            <small>Revenue less mock expenses</small>
          </div>
        </div>
        <div className="fin-summary__secondary">
          <div className="fin-summary__mini">
            <span>Outstanding receivables</span>
            <strong>{money(outstanding)}</strong>
          </div>
          <div className="fin-summary__mini">
            <span>Overdue</span>
            <strong>{money(overdue)}</strong>
          </div>
          <div className="fin-summary__mini">
            <span>Customer invoices</span>
            <strong>{records.length}</strong>
          </div>
          <div className="fin-summary__mini">
            <span>Paid invoices</span>
            <strong>{paid} of {records.length}</strong>
          </div>
        </div>
      </section>

      <div className="fin-grid">
        <div className="fin-stack">
          <section className="fin-panel" aria-label="Customer invoices">
            <div className="fin-panel__head">
              <div><h2>Customer invoices</h2><p>Outstanding and settled mock invoices</p></div>
              <Link className="fin-panel__link" to="/finance/invoices">View all</Link>
            </div>
            <div className="fin-list">
              {recent.map((record) => (
                <Link className="fin-list__row" key={record.id} to={`/finance/invoices/${encodeURIComponent(record.id)}`}>
                  <span className="fin-list__copy">
                    <strong>{textValue(record.values.name)} · {invoiceCustomer(record)}</strong>
                    <span>Due {recordDate(record.values.due_date)} · {textValue(record.values.reference) || "No reference"}</span>
                  </span>
                  <span className="fin-list__value">
                    <strong>{money(invoiceOutstanding(record))}</strong>
                    <Badge tone={invoiceStatusTone(record.values.status)}>{invoiceStatusLabel(record.values.status)}</Badge>
                  </span>
                </Link>
              ))}
              {recent.length === 0 && (
                <div className="fin-empty">
                  <h3>No invoices</h3>
                  <p>There are no customer invoices for this demonstration company.</p>
                </div>
              )}
            </div>
            <p className="fin-panel__note">Outstanding amounts are mock record values and are not a reconciled ledger balance.</p>
          </section>

          <section className="fin-panel" aria-label="Recent transactions">
            <div className="fin-panel__head">
              <div><h2>Recent transactions</h2><p>Latest synthetic invoice activity</p></div>
              <Link className="fin-panel__link" to="/finance/transactions">View all</Link>
            </div>
            <div className="fin-list">
              {transactions.map((transaction) => (
                <div className="fin-list__row" key={transaction.id}>
                  <span className="fin-list__copy">
                    <strong>{transaction.reference} · {transaction.party}</strong>
                    <span>{transaction.description} · {transaction.date}</span>
                  </span>
                  <span className="fin-list__value">
                    <strong>{money(transaction.amount)}</strong>
                    <Badge tone={transaction.status === "Paid" ? "success" : transaction.status === "Overdue" ? "danger" : "warning"}>{transaction.status}</Badge>
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="fin-stack">
          <section className="fin-panel" aria-label="Vendor bills and payments">
            <div className="fin-panel__head">
              <div><h2>Vendor bills and payments</h2><p>Unavailable in the Phase 04 mock dataset</p></div>
            </div>
            <div className="fin-empty">
              <h3>No vendor bills</h3>
              <p>Purchase bills are not part of the supported mock records, so no payable balance is shown.</p>
              <Link className="fin-panel__link" to="/finance/bills">Open vendor bills</Link>
            </div>
            <div className="fin-empty">
              <h3>No payments</h3>
              <p>Payment capture and matching are simulated in bank reconciliation only.</p>
              <Link className="fin-panel__link" to="/work/reconciliation">Open reconciliation</Link>
            </div>
          </section>

          <section className="fin-panel" aria-label="Financial reports">
            <div className="fin-panel__head">
              <div><h2>Reporting</h2><p>Receivable summaries from mock records</p></div>
              <Link className="fin-panel__link" to="/finance/reports">Open</Link>
            </div>
            <div className="fin-panel__body">
              <p className="fin-copy">
                Group outstanding invoice amounts by customer or status. Report totals are presentation
                aggregations of the mock records, not authoritative financial statements.
              </p>
            </div>
          </section>
        </div>
      </div>
    </FinancePage>
  );
}
