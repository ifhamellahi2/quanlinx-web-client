import { Link, useLocation, useParams } from "react-router-dom";
import { PageTitle } from "../layouts/AppShell";

const featureLabels: Record<string, string> = {
  approvals: "Pending approvals",
  bills: "Vendor bills",
  bom: "Bills of materials",
  invoices: "Invoices",
  inventory: "Inventory overview",
  pos: "Point of Sale sessions",
  production: "Production orders",
  products: "Products",
  purchases: "Purchase orders",
  quotations: "Quotations",
  reports: "Financial reports",
  sales: "Sales orders",
};

export function PendingFeaturePage() {
  const { feature } = useParams();
  const location = useLocation();
  const isSettings = location.pathname === "/settings";
  const title = isSettings ? "Workspace settings" : featureLabels[feature ?? ""] ?? "Workspace feature";

  return (
    <div className="page">
      <PageTitle title={title} description="This destination is part of the future application experience." />
      <section className="pending-feature">
        <h2>Not implemented in this phase</h2>
        <p>This frontend-only demonstration keeps the navigation real without implying that this business workflow is available. The destination will require a supported customer Odoo configuration in a later phase.</p>
        <Link className="button button--secondary" to="/">Return to business overview</Link>
      </section>
    </div>
  );
}
