import { Link } from "react-router-dom";
import { FinancePage } from "./FinanceLayout";

export function FinanceUnavailablePage({ kind }: { kind: "bills" | "payments" }) {
  const isBills = kind === "bills";
  return (
    <FinancePage
      title={isBills ? "Vendor bills" : "Payments"}
      description={isBills
        ? "Supplier bills are not part of the supported Phase 04 mock dataset."
        : "Payment capture and allocation are not part of the supported Phase 04 mock dataset."}
    >
      <section className="fin-panel" aria-label={isBills ? "Vendor bills unavailable" : "Payments unavailable"}>
        <div className="fin-panel__head">
          <div>
            <h2>{isBills ? "No vendor bill records" : "No payment records"}</h2>
            <p>{isBills ? "No payable balance is shown because none is supported." : "No payment allocation or settlement is simulated here."}</p>
          </div>
        </div>
        <div className="fin-empty">
          <h3>{isBills ? "Supplier bills are unavailable in this mock workspace" : "Payments are unavailable in this mock workspace"}</h3>
          <p>
            {isBills
              ? "Purchase orders exist, but vendor bills and payable balances are not seeded for the accounting model. This page stays empty rather than inventing a balance."
              : "Customer invoice outstanding amounts remain visible, but there is no payment journal. Bank statement matching is the only simulated payment workflow in this phase."}
          </p>
          <Link className="fin-panel__link" to={isBills ? "/pending/purchases" : "/work/reconciliation"}>
            {isBills ? "Open purchase orders" : "Open bank reconciliation"}
          </Link>
        </div>
        <p className="fin-panel__note">No accounting entry, settlement or external payment is created by this page.</p>
      </section>
    </FinancePage>
  );
}
