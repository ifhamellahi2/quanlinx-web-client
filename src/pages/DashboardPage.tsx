import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { useProviders } from "../app/AppProviders";
import { Badge, Button, Skeleton } from "../components/ui/Primitives";
import { SpectrumDotMatrixChart } from "../components/charts/SpectrumDotMatrixChart";
import { useWorkspace } from "../features/workspace/WorkspaceProvider";
import { applicationCatalog } from "../applications/catalog";
import type { DashboardMetric, DashboardPeriod, DashboardTransaction, NavigationApplication } from "../types/domain";
import "./dashboard-v2.css";

const metricWidgets: Record<string, string> = {
  receivables: "receivables",
  payables: "payables",
  inventory: "stock-alerts",
};

const periodLabels: Record<DashboardPeriod, string> = {
  week: "This week",
  month: "This month",
  quarter: "This quarter",
};

const lowerIsBetter = new Set(["expenses", "payables", "receivables", "inventory"]);

/** Widgets contributed by the installed applications in the current navigation. */
export function collectActiveWidgets(navigation: NavigationApplication[]): Set<string> {
  return new Set(applicationCatalog
    .filter((application) => navigation.some((item) => item.id === application.id && item.installed && item.enabled))
    .flatMap((application) => application.dashboardWidgets));
}

function formatCurrency(value: number, compact = false) {
  return `PKR ${new Intl.NumberFormat("en-PK", {
    maximumFractionDigits: compact ? 2 : 0,
    notation: compact ? "compact" : "standard",
  }).format(value)}`;
}

function metricDescription(metric: DashboardMetric) {
  if (metric.id === "inventory") return `${metric.value} items below reorder point`;
  if (metric.id === "approvals") return metric.value ? `${metric.value} need your review` : "Nothing needs review";
  if (metric.changePercent === 0) return metric.comparisonLabel;
  const direction = metric.changePercent > 0 ? "higher" : "lower";
  return `${Math.abs(metric.changePercent).toFixed(1)}% ${direction} ${metric.comparisonLabel}`;
}

function trendTone(metric: DashboardMetric) {
  if (["inventory", "approvals"].includes(metric.id) || metric.changePercent === 0) return "neutral";
  const favorable = lowerIsBetter.has(metric.id) ? metric.changePercent < 0 : metric.changePercent > 0;
  return favorable ? "favorable" : "unfavorable";
}

function metricValue(metric: DashboardMetric) {
  if (["orders", "inventory", "approvals", "warehouses", "batches", "work-orders", "discounts"].includes(metric.id)) {
    return new Intl.NumberFormat("en-PK").format(metric.value);
  }
  return formatCurrency(metric.value, true);
}

function DashboardLoading() {
  return (
    <div className="dashboard-v2" aria-label="Loading business overview">
      <div className="dash-loading">
        <Skeleton />
        <div className="dash-loading__row"><Skeleton /><Skeleton /><Skeleton /></div>
        <Skeleton className="dash-loading__chart" />
      </div>
    </div>
  );
}

function TransactionDialog({
  transaction,
  onClose,
}: {
  transaction: DashboardTransaction | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  return (
    <Dialog.Root open={Boolean(transaction)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="transaction-dialog">
          <Dialog.Title className="dialog-title">Transaction preview</Dialog.Title>
          <Dialog.Description className="dialog-description">
            Demonstration record · {transaction?.reference}
          </Dialog.Description>
          {transaction && (
            <dl className="transaction-preview">
              <div><dt>Reference</dt><dd>{transaction.reference}</dd></div>
              <div><dt>Description</dt><dd>{transaction.description}</dd></div>
              <div><dt>Customer</dt><dd>{transaction.party}</dd></div>
              <div><dt>Date</dt><dd>{transaction.date}</dd></div>
              <div><dt>Status</dt><dd>{transaction.status}</dd></div>
              <div><dt>Total</dt><dd className="numeric">{formatCurrency(transaction.amount)}</dd></div>
            </dl>
          )}
          <div className="transaction-dialog__actions">
            <Dialog.Close asChild><Button variant="secondary">Close preview</Button></Dialog.Close>
            <Button onClick={() => {
              if (!transaction) return;
              const path = transaction.path;
              onClose();
              navigate(path);
            }}>Open transaction</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function DashboardPage() {
  const providers = useProviders();
  const { companyId, configuration } = useWorkspace();
  const [period, setPeriod] = useState<DashboardPeriod>("month");
  const [selectedTransaction, setSelectedTransaction] = useState<DashboardTransaction | null>(null);
  const { data: user } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  const { data: navigation = [] } = useQuery({
    queryKey: ["navigation", companyId, user?.role],
    queryFn: () => providers.navigation.getForCompany(companyId, user?.role ?? ""),
    enabled: Boolean(user),
  });
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["dashboard", companyId, period],
    queryFn: () => providers.dashboard.getDashboard(companyId, period),
  });

  const activeWidgets = useMemo(() => collectActiveWidgets(navigation), [navigation]);

  const metrics = data?.metrics ?? [];
  const primaryMetrics = useMemo(() => {
    const preferred = ["revenue", "expenses", "profit"];
    return preferred
      .map((id) => metrics.find((metric) => metric.id === id))
      .filter((metric): metric is DashboardMetric => Boolean(metric));
  }, [metrics]);
  const secondaryMetrics = useMemo(() => metrics
    .filter((metric) => !primaryMetrics.some((primary) => primary.id === metric.id))
    .filter((metric) => metric.id !== "approvals" || user?.role === "Workspace administrator")
    .filter((metric) => !metricWidgets[metric.id] || activeWidgets.has(metricWidgets[metric.id]))
    .slice(0, 4), [metrics, primaryMetrics, user?.role, activeWidgets]);
  const activities = data?.activities.filter((activity) =>
    activity.category !== "approval" || user?.role === "Workspace administrator",
  ) ?? [];
  const showRevenue = activeWidgets.has("revenue") || activeWidgets.has("store-sales");
  const financeAvailable = navigation.some((application) => application.id === "accounting" && application.installed && application.enabled);
  const overdueTransactions = data?.transactions.filter((transaction) => transaction.status === "Overdue") ?? [];
  const overdueValue = overdueTransactions.reduce((sum, transaction) => sum + transaction.amount, 0);
  const receivables = metrics.find((metric) => metric.id === "receivables");
  const inventory = metrics.find((metric) => metric.id === "inventory");
  const approvals = metrics.find((metric) => metric.id === "approvals");

  if (isPending) return <DashboardLoading />;
  if (isError || !data) {
    return (
      <div className="dashboard-v2">
        <header className="dash-head">
          <div className="dash-head__copy">
            <p className="dash-eyebrow">Business overview</p>
            <h1>Business overview</h1>
          </div>
        </header>
        <div className="dash-error" role="alert">
          <strong>Dashboard data is unavailable.</strong>
          <span>{error instanceof Error ? error.message : "The mock provider did not return business data."}</span>
          <Button variant="secondary" onClick={() => void refetch()}>Try again</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="page dashboard-v2">
      <header className="dash-head">
        <div className="dash-head__copy">
          <h1>Business overview</h1>
          <p className="dash-context">
            <span>{configuration?.name ?? "Demonstration workspace"}</span>
            <span>{configuration?.businessType ?? "Workspace"}</span>
            <span>{periodLabels[period]} · PKR</span>
          </p>
        </div>
        <div className="dash-head__actions">
          <label className="dash-period">
            <span className="sr-only">Dashboard period</span>
            <select
              aria-label="Dashboard period"
              value={period}
              onChange={(event) => setPeriod(event.target.value as DashboardPeriod)}
            >
              {Object.entries(periodLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          {financeAvailable && <Link className="button button--secondary" to="/finance">Finance overview</Link>}
          {financeAvailable && <Link className="button button--primary" to="/finance/invoices/new">New invoice</Link>}
        </div>
      </header>

      <p className="dash-demo">
        <span className="dash-demo__dot" aria-hidden="true" />
        <span><strong>Demonstration data.</strong> Values are mock records; no live accounting service is connected.</span>
      </p>

      <section className="dash-summary" aria-label="Financial summary">
        <div className="dash-summary__primary">
          {primaryMetrics.map((metric) => (
            <Link className="dash-stat" to={metric.path} key={metric.id}>
              <span className="dash-stat__label">{metric.label}</span>
              <strong className="dash-stat__value">{metricValue(metric)}</strong>
              <span className={`dash-stat__note dash-stat__note--${trendTone(metric)}`}>{metricDescription(metric)}</span>
            </Link>
          ))}
        </div>
        <div className="dash-summary__secondary">
          {secondaryMetrics.map((metric) => (
            <Link className="dash-mini" to={metric.path} key={metric.id}>
              <span>{metric.label}</span>
              <strong>{metricValue(metric)}</strong>
            </Link>
          ))}
        </div>
      </section>

      <div className="dash-grid">
        {showRevenue && (
          <section className="dash-panel dash-panel--revenue" aria-label="Revenue overview">
            <div className="dash-panel__head">
              <div>
                <h2>Revenue</h2>
                <p>Recorded sales · {periodLabels[period].toLowerCase()}</p>
              </div>
              <div className="dash-panel__figure">
                <strong>{formatCurrency(data.revenue)}</strong>
                <span>Recorded · PKR</span>
              </div>
            </div>
            <div className="dash-panel__body">
              <SpectrumDotMatrixChart
                data={data.revenueSeries.map((point) => ({ label: point.label, value: point.revenue }))}
                label="Revenue by period"
              />
            </div>
          </section>
        )}

        <section className="dash-panel dash-panel--attention" aria-label="Needs attention">
          <div className="dash-panel__head">
            <div><h2>Needs attention</h2><p>Items with a due or review signal</p></div>
            <Link className="dash-panel__link" to="/finance/invoices">Invoices</Link>
          </div>
          <div className="dash-attention">
            <Link className="dash-attention__row" to="/finance/invoices?status=overdue">
              <span className="dash-attention__copy">
                <strong>Overdue receivables</strong>
                <span>{overdueTransactions.length || 0} invoice{overdueTransactions.length === 1 ? "" : "s"} past due</span>
              </span>
              <span className="dash-attention__value">
                <strong>{formatCurrency(overdueValue, true)}</strong>
                <span>PKR outstanding</span>
              </span>
            </Link>
            <Link className="dash-attention__row" to={receivables?.path ?? "/finance/invoices"}>
              <span className="dash-attention__copy">
                <strong>Open receivables</strong>
                <span>Awaiting customer payment</span>
              </span>
              <span className="dash-attention__value">
                <strong>{receivables ? formatCurrency(receivables.value, true) : "—"}</strong>
                <span>Mock summary</span>
              </span>
            </Link>
            <Link className="dash-attention__row" to="/pending/inventory">
              <span className="dash-attention__copy">
                <strong>Inventory alerts</strong>
                <span>Below the reorder point</span>
              </span>
              <span className="dash-attention__value">
                <strong>{inventory ? inventory.value : data.inventoryAlerts}</strong>
                <span>items</span>
              </span>
            </Link>
            {user?.role === "Workspace administrator" && (
              <Link className="dash-attention__row" to="/pending/approvals">
                <span className="dash-attention__copy">
                  <strong>Pending approvals</strong>
                  <span>Waiting for an administrator</span>
                </span>
                <span className="dash-attention__value">
                  <strong>{approvals?.value ?? data.pendingApprovals}</strong>
                  <span>records</span>
                </span>
              </Link>
            )}
          </div>
        </section>

        <section className="dash-panel dash-panel--transactions" aria-label="Recent transactions">
          <div className="dash-panel__head">
            <div><h2>Recent transactions</h2><p>Latest invoice activity · synthetic records</p></div>
            <Link className="dash-panel__link" to="/finance/transactions">View all</Link>
          </div>
          <div className="dash-transactions">
            {data.transactions.slice(0, 5).map((transaction) => (
              <button
                className="dash-transaction"
                key={transaction.id}
                type="button"
                onClick={() => setSelectedTransaction(transaction)}
                aria-label={`Preview ${transaction.reference}`}
              >
                <span className="dash-transaction__main">
                  <strong>{transaction.reference}</strong>
                  <span>{transaction.party} · {transaction.date}</span>
                </span>
                <span className="dash-transaction__amount">
                  <strong className="numeric">{formatCurrency(transaction.amount)}</strong>
                  <Badge tone={transaction.status === "Paid" ? "success" : transaction.status === "Overdue" ? "danger" : "warning"}>{transaction.status}</Badge>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="dash-panel dash-panel--categories" aria-label="Sales by category">
          <div className="dash-panel__head">
            <div><h2>Sales by category</h2><p>Share of period revenue</p></div>
          </div>
          <div className="dash-panel__body">
            {data.salesCategories.map((category) => (
              <div className="dash-category" key={category.name}>
                <span className="dash-category__heading">
                  <strong>{category.name}</strong>
                  <span>{category.sharePercent}%</span>
                </span>
                <span className="dash-category__amount numeric">{formatCurrency(category.revenue)}</span>
                <div className="dash-category__bar"><span style={{ width: `${category.sharePercent}%` }} /></div>
              </div>
            ))}
            <div className="dash-category-total">
              <span>Total revenue</span>
              <strong className="numeric">{formatCurrency(data.revenue)}</strong>
            </div>
          </div>
        </section>

        <section className="dash-panel dash-panel--activity" aria-label="Upcoming activities">
          <div className="dash-panel__head">
            <div><h2>Upcoming activity</h2><p>Follow-ups and items that need a decision</p></div>
            {user?.role === "Workspace administrator" && <Badge tone="amber">{data.pendingApprovals} approvals</Badge>}
          </div>
          <div className="dash-activity">
            {activities.map((activity) => (
              <Link className="dash-activity__row" to={activity.path} key={activity.id}>
                <span className={`dash-activity__marker dash-activity__marker--${activity.category}`} aria-hidden="true" />
                <span className="dash-activity__copy">
                  <strong>{activity.title}</strong>
                  <span>{activity.description}</span>
                  <span className="dash-activity__due">{activity.due}</span>
                </span>
              </Link>
            ))}
            {activities.length === 0 && <p className="dash-empty">There are no upcoming activities for your role.</p>}
          </div>
        </section>
      </div>

      <TransactionDialog transaction={selectedTransaction} onClose={() => setSelectedTransaction(null)} />
    </div>
  );
}
