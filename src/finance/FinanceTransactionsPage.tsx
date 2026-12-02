import { Link } from "react-router-dom";
import { Skeleton } from "../components/ui/Primitives";
import { FinancePage } from "./FinanceLayout";
import { FinanceLedgerTable } from "./FinanceLedgerTable";
import { useFinanceInvoices } from "./useFinanceData";

export function FinanceTransactionsPage() {
  const invoices = useFinanceInvoices();
  return (
    <FinancePage
      title="Transactions"
      description="Customer invoice transactions from the mock ledger, with references, parties, dates and amounts."
      actions={<Link className="button button--secondary" to="/finance/invoices">Customer invoices</Link>}
    >
      {invoices.isError ? (
        <div className="fin-state" role="alert">
          <strong>Transactions are unavailable.</strong>
          <span>{invoices.error instanceof Error ? invoices.error.message : "The mock provider did not return records."}</span>
        </div>
      ) : invoices.isPending ? (
        <div className="fin-loading" aria-label="Loading transactions">
          <Skeleton className="fin-loading__table" />
        </div>
      ) : (
        <FinanceLedgerTable records={invoices.data?.records ?? []} mode="transactions" />
      )}
      <p className="fin-copy">
        Vendor bills, payments and journals are not part of the Phase 04 mock dataset. Bank matching is
        available as a simulated workspace in reconciliation.
      </p>
    </FinancePage>
  );
}
