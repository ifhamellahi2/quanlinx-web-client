import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight01Icon, Add01Icon } from "@hugeicons/core-free-icons";
import { useProviders } from "../app/AppProviders";
import { Badge, Button, Skeleton } from "../components/ui/Primitives";
import { Icon } from "../components/ui/Icon";
import { PageTitle } from "../layouts/AppShell";
import { useWorkspace } from "../features/workspace/WorkspaceProvider";
import { applicationCatalog } from "../applications/catalog";
import type { DashboardData, DashboardPeriod, DashboardTransaction } from "../types/domain";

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

function formatCurrency(value: number, compact = false) {
  return `PKR ${new Intl.NumberFormat("en-PK", {
    maximumFractionDigits: compact ? 2 : 0,
    notation: compact ? "compact" : "standard",
  }).format(value)}`;
}

function metricDescription(metric: DashboardData["metrics"][number]) {
  if (metric.id === "inventory") return `${metric.value} items below reorder point`;
  if (metric.id === "approvals") return metric.value ? `${metric.value} need your review` : "Not available for this role";
  const sign = metric.changePercent > 0 ? "+" : "";
  return `${sign}${metric.changePercent}% ${metric.comparisonLabel}`;
}

function trendTone(metric: DashboardData["metrics"][number]) {
  if (metric.id === "approvals" || metric.changePercent === 0) return "neutral";
  const lowerIsBetter = ["expenses", "payables", "receivables", "inventory"].includes(metric.id);
  const favorable = lowerIsBetter ? metric.changePercent < 0 : metric.changePercent > 0;
  return favorable ? "favorable" : "unfavorable";
}

function RevenueChart({ data }: { data: DashboardData["revenueSeries"] }) {
  const width = 660;
  const height = 220;
  const padX = 58;
  const padY = 24;
  const maxValue = Math.max(...data.map((point) => point.revenue), 1);
  const tickFormat = new Intl.NumberFormat("en-PK", { notation: "compact", maximumFractionDigits: 1 });
  const points = data.map((point, index) => ({
    ...point,
    x: padX + (index * (width - padX * 2)) / Math.max(data.length - 1, 1),
    y: height - padY - (point.revenue / maxValue) * (height - padY * 2),
  }));
  const line = points.map((point) => `${point.x},${point.y}`).join(" ");
  const summary = points.map((point) => `${point.label}: ${formatCurrency(point.revenue)}`).join("; ");

  return (
    <div className="revenue-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Revenue by period. ${summary}.`}>
        <text x={6} y={12} className="revenue-chart__axis">PKR</text>
        {[0, 1, 2].map((lineIndex) => {
          const y = padY + lineIndex * ((height - padY * 2) / 2);
          return (
            <g key={lineIndex}>
              <line x1={padX} x2={width - padX} y1={y} y2={y} className="revenue-chart__gridline" />
              <text x={6} y={y + 3} className="revenue-chart__tick">{tickFormat.format(maxValue * (1 - lineIndex / 2))}</text>
            </g>
          );
        })}
        <polyline points={line} className="revenue-chart__line" />
        {points.map((point) => (
          <circle key={point.label} cx={point.x} cy={point.y} r="5" className="revenue-chart__dot" tabIndex={0}>
            <title>{`${point.label}: ${formatCurrency(point.revenue)}`}</title>
          </circle>
        ))}
        {points.map((point) => (
          <text key={`label-${point.label}`} x={point.x} y={height - 2} textAnchor="middle" className="revenue-chart__label">{point.label}</text>
        ))}
      </svg>
    </div>
  );
}

function DashboardLoading() {
  return (
    <div className="dashboard-loading" aria-label="Loading business overview">
      <Skeleton className="dashboard-loading__title" />
      <div className="dashboard-loading__metrics">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} />)}</div>
      <Skeleton className="dashboard-loading__chart" />
    </div>
  );
}

export function DashboardPage() {
  const providers = useProviders();
  const navigate = useNavigate();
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
  const hasSales = navigation.some((application) => application.id === "sales" && application.enabled);
  const displayedMetrics = useMemo(() => {
    if (!data) return [];
    return data.metrics.slice(0, 4);
  }, [data]);
  const activeWidgets = useMemo(() => new Set(applicationCatalog
    .filter((application) => navigation.some((item) => item.id === application.id && item.installed && item.enabled))
    .flatMap((application) => application.dashboardWidgets)), [navigation]);
  const secondaryMetrics = useMemo(() => data?.metrics.slice(4)
    .filter((metric) => metric.id !== "approvals" || user?.role === "Workspace administrator")
    .filter((metric) => !metricWidgets[metric.id] || activeWidgets.has(metricWidgets[metric.id]))
    ?? [], [data, user?.role, activeWidgets]);
  const activities = data?.activities.filter((activity) =>
    activity.category !== "approval" || user?.role === "Workspace administrator",
  ) ?? [];
  const showRevenue = activeWidgets.has("revenue") || activeWidgets.has("store-sales");
  const enabledApps = navigation.filter((application) =>
    application.installed && application.enabled && !["dashboard", "app-center", "settings"].includes(application.id),
  ).length;

  if (isPending) return <div className="page"><DashboardLoading /></div>;
  if (isError || !data) {
    return (
      <div className="page">
        <PageTitle title="Business overview" description="A clear view of your demonstration workspace." />
        <div className="dashboard-error" role="alert">
          <strong>Dashboard data is unavailable.</strong>
          <span>{error instanceof Error ? error.message : "The mock provider did not return business data."}</span>
          <Button variant="secondary" onClick={() => void refetch()}>Try again</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="page dashboard-page">
      <PageTitle
        title="Business overview"
        description={`${configuration?.businessType ?? "Workspace"} · Demonstration data only`}
        actions={
          <div className="dashboard-controls">
            <label className="sr-only" htmlFor="dashboard-period">Dashboard period</label>
            <select id="dashboard-period" className="dashboard-period" value={period} onChange={(event) => setPeriod(event.target.value as DashboardPeriod)}>
              {Object.entries(periodLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
            <Link className="button button--primary dashboard-create" to="/contacts/new"><Icon icon={Add01Icon} size={16} /> New contact</Link>
          </div>
        }
      />

      <div className="dashboard-context">
        <span className="demo-banner__dot" />
        <span>Showing mock records for <strong>{configuration?.name ?? "your workspace"}</strong></span>
        <span className="dashboard-context__period">{periodLabels[period]} · PKR</span>
      </div>

      <section className="metric-grid" aria-label="Financial summary">
        {displayedMetrics.map((metric) => (
          <Link className="metric-card" to={metric.path} key={metric.id}>
            <span className="metric-card__label">{metric.label}</span>
            <strong className="metric-card__value numeric">
              {metric.id === "orders" ? new Intl.NumberFormat("en-PK").format(metric.value) : formatCurrency(metric.value, true)}
            </strong>
            <span className={`metric-card__change trend--${trendTone(metric)}`}>
              {metricDescription(metric)}
            </span>
          </Link>
        ))}
      </section>

      <section className="dashboard-secondary-metrics" aria-label="Business activity summary">
        {secondaryMetrics.map((metric) => {
          return (
            <Link className="secondary-metric" to={metric.path} key={metric.id}>
              <span>{metric.label}</span>
              <strong className="numeric">{metric.id === "inventory" || metric.id === "approvals" ? metric.value : formatCurrency(metric.value, true)}</strong>
            </Link>
          );
        })}
      </section>

      <div className="dashboard-content-grid">
        {showRevenue && (<>
      <section className="dashboard-panel dashboard-panel--revenue">
          <div className="dashboard-panel__heading">
            <div>
              <h2>Revenue overview</h2>
              <p>{formatCurrency(data.revenue)} · {periodLabels[period].toLowerCase()}</p>
            </div>
            <Link className="text-link" to="/pending/reports">View report <Icon icon={ArrowRight01Icon} size={15} /></Link>
          </div>
          <RevenueChart data={data.revenueSeries} />
          <div className="dashboard-chart-legend"><span /> Revenue <small>PKR</small></div>
        </section>

        <section className="dashboard-panel dashboard-panel--categories">
          <div className="dashboard-panel__heading">
            <div><h2>Sales by category</h2><p>Share of period revenue</p></div>
          </div>
          <div className="category-list">
            {data.salesCategories.map((category, index) => (
              <div className="category-row" key={category.name}>
                <div className="category-row__heading">
                  <span className={`category-dot category-dot--${index}`} />
                  <strong>{category.name}</strong>
                  <span>{category.sharePercent}%</span>
                </div>
                <div className="category-track"><span style={{ width: `${category.sharePercent}%` }} /></div>
                <small className="numeric">{formatCurrency(category.revenue)}</small>
              </div>
            ))}
          </div>
          <div className="category-total"><span>Total revenue</span><strong className="numeric">{formatCurrency(data.salesCategories.reduce((sum, item) => sum + item.revenue, 0))}</strong></div>
        </section>

        <section className="dashboard-panel dashboard-panel--transactions">
          <div className="dashboard-panel__heading">
            <div><h2>Recent transactions</h2><p>Latest activity · synthetic records</p></div>
            <Link className="text-link" to={hasSales ? "/pending/sales" : "/apps"}>View all <Icon icon={ArrowRight01Icon} size={15} /></Link>
          </div>
          <div className="transaction-list">
            {data.transactions.slice(0, 5).map((transaction) => (
              <button className="transaction-row" key={transaction.id} type="button" onClick={() => setSelectedTransaction(transaction)} aria-label={`Preview ${transaction.reference}`}>
                <span className="transaction-row__main">
                  <strong>{transaction.reference}</strong>
                  <small>{transaction.party} · {transaction.date}</small>
                </span>
                <span className="transaction-row__amount">
                  <strong className="numeric">{formatCurrency(transaction.amount)}</strong>
                  <Badge tone={transaction.status === "Paid" ? "success" : transaction.status === "Overdue" ? "danger" : "warning"}>{transaction.status}</Badge>
                </span>
              </button>
            ))}
          </div>
        </section>
      </>)}

        <section className="dashboard-panel dashboard-panel--activities">
          <div className="dashboard-panel__heading">
            <div><h2>Upcoming activities</h2><p>Items requiring attention</p></div>
            {user?.role === "Workspace administrator" && <Badge tone="amber">{data.pendingApprovals} approvals</Badge>}
          </div>
          <div className="activity-list">
            {activities.map((activity) => (
              <Link className="activity-row" to={activity.path} key={activity.id}>
                <span className={`activity-row__marker activity-row__marker--${activity.category}`} />
                <span className="activity-row__copy"><strong>{activity.title}</strong><small>{activity.description}</small></span>
                <span className="activity-row__due">{activity.due}</span>
              </Link>
            ))}
            {activities.length === 0 && <p className="dashboard-empty">There are no upcoming activities for your role.</p>}
          </div>
          <p className="dashboard-footnote">{enabledApps} business applications enabled · {activeWidgets.size} dashboard widgets available</p>
        </section>
      </div>
      <Dialog.Root open={Boolean(selectedTransaction)} onOpenChange={(open) => { if (!open) setSelectedTransaction(null); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="transaction-dialog">
            <Dialog.Title className="dialog-title">Transaction preview</Dialog.Title>
            <Dialog.Description className="dialog-description">Synthetic demonstration record · {selectedTransaction?.reference}</Dialog.Description>
            {selectedTransaction && (
              <dl className="transaction-preview">
                <div><dt>Reference</dt><dd>{selectedTransaction.reference}</dd></div>
                <div><dt>Description</dt><dd>{selectedTransaction.description}</dd></div>
                <div><dt>Customer</dt><dd>{selectedTransaction.party}</dd></div>
                <div><dt>Date</dt><dd>{selectedTransaction.date}</dd></div>
                <div><dt>Status</dt><dd>{selectedTransaction.status}</dd></div>
                <div><dt>Total</dt><dd className="numeric">{formatCurrency(selectedTransaction.amount)}</dd></div>
              </dl>
            )}
            <div className="transaction-dialog__actions">
              <Dialog.Close asChild><Button variant="secondary">Close preview</Button></Dialog.Close>
              <Button onClick={() => {
                if (!selectedTransaction) return;
                const path = selectedTransaction.path;
                setSelectedTransaction(null);
                navigate(path);
              }}>Open transaction</Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
