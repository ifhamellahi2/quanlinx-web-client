import { Link, useSearchParams } from "react-router-dom";
import { Button, Skeleton } from "../components/ui/Primitives";
import { FinancePage } from "./FinanceLayout";
import { FinanceLedgerTable } from "./FinanceLedgerTable";
import { useFinanceInvoices } from "./useFinanceData";
import { hasOverdue, invoiceOutstanding, invoiceTotal, money } from "./finance-utils";

export function FinanceInvoiceListPage() {
  const [params, setParams] = useSearchParams();
  const invoices = useFinanceInvoices();
  const records = invoices.data?.records ?? [];
  const outstanding = records.reduce((sum, record) => sum + invoiceOutstanding(record), 0);
  const overdue = records.filter(hasOverdue).reduce((sum, record) => sum + invoiceOutstanding(record), 0);
  const invoiced = records.reduce((sum, record) => sum + invoiceTotal(record), 0);
  const status = params.get("status") ?? "";

  return (
    <FinancePage
      title="Customer invoices"
      description="A compact receivable ledger with reference, customer, dates, amounts and status."
      actions={<Link className="button button--primary" to="/finance/invoices/new">New invoice</Link>}
    >
      {invoices.isError ? (
        <div className="fin-state" role="alert">
          <strong>Invoices are unavailable.</strong>
          <span>{invoices.error instanceof Error ? invoices.error.message : "The mock provider did not return invoice records."}</span>
          <Button variant="secondary" onClick={() => void invoices.refetch()}>Try again</Button>
        </div>
      ) : invoices.isPending ? (
        <div className="fin-loading" aria-label="Loading customer invoices">
          <div className="fin-loading__row"><Skeleton /><Skeleton /><Skeleton /></div>
          <Skeleton className="fin-loading__table" />
        </div>
      ) : (
        <>
          <section className="fin-summary" aria-label="Receivable summary">
            <div className="fin-summary__primary">
              <div className="fin-summary__item">
                <span>Invoiced</span>
                <strong>{money(invoiced)}</strong>
                <small>{records.length} customer invoice{records.length === 1 ? "" : "s"}</small>
              </div>
              <div className="fin-summary__item">
                <span>Outstanding</span>
                <strong>{money(outstanding)}</strong>
                <small>Mock residual amounts</small>
              </div>
              <div className="fin-summary__item">
                <span>Overdue</span>
                <strong>{money(overdue)}</strong>
                <small>Past the recorded due date</small>
              </div>
            </div>
          </section>

          <FinanceLedgerTable
            records={records}
            initialStatus={status}
            onStatusChange={(value) => {
              const next = new URLSearchParams(params);
              if (value) next.set("status", value);
              else next.delete("status");
              setParams(next, { replace: true });
            }}
          />
        </>
      )}
    </FinancePage>
  );
}
