import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import "./finance.css";

const financeSections = [
  { id: "overview", label: "Overview", to: "/finance" },
  { id: "invoices", label: "Customer invoices", to: "/finance/invoices" },
  { id: "bills", label: "Vendor bills", to: "/finance/bills" },
  { id: "payments", label: "Payments", to: "/finance/payments" },
  { id: "transactions", label: "Transactions", to: "/finance/transactions" },
  { id: "reconciliation", label: "Bank reconciliation", to: "/work/reconciliation" },
  { id: "reports", label: "Reporting", to: "/finance/reports" },
];

export function FinanceNav() {
  return (
    <nav className="fin-nav" aria-label="Finance destinations">
      {financeSections.map((section) => (
        <NavLink
          key={section.id}
          to={section.to}
          end={section.to === "/finance"}
          className={({ isActive }) => `fin-nav__link ${isActive ? "is-active" : ""}`.trim()}
        >
          {section.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function FinancePage({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="page fin-page">
      <header className="fin-head">
        <div className="fin-head__copy">
          <p className="fin-eyebrow">Finance</p>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {actions && <div className="fin-head__actions">{actions}</div>}
      </header>
      <FinanceNav />
      <p className="fin-demo">
        <span className="fin-demo__dot" aria-hidden="true" />
        Presentation-only finance workspace · mock records, no posting, payments or tax calculation
      </p>
      {children}
    </div>
  );
}
