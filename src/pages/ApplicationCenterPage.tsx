import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useProviders } from "../app/AppProviders";
import { AlertState, Badge, Button, EmptyState, Skeleton } from "../components/ui/Primitives";
import { PageTitle } from "../layouts/AppShell";
import { useWorkspace } from "../features/workspace/WorkspaceProvider";
import { ApplicationCard, LifecycleDialog } from "../applications/ui";
import type { ApplicationCatalogEntry, ApplicationOperationKind } from "../applications/contracts";

type CatalogTab = "all" | "installed" | "available" | "updatable";

const tabs: Array<{ id: CatalogTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "installed", label: "Installed" },
  { id: "available", label: "Available" },
  { id: "updatable", label: "Updatable" },
];

export function ApplicationCenterPage() {
  const providers = useProviders();
  const { companyId, configuration, companies, configurations, setCompanyId } = useWorkspace();
  const [tab, setTab] = useState<CatalogTab>("all");
  const [category, setCategory] = useState("All");
  const [connectionError, setConnectionError] = useState(false);
  const [dialog, setDialog] = useState<{ kind: ApplicationOperationKind; application: ApplicationCatalogEntry } | null>(null);

  const { data: user } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  const role = user?.role;
  const {
    data: applications = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["applications", companyId, role],
    queryFn: () => providers.applications.listApplications(companyId, role),
    enabled: !connectionError,
  });

  const categories = useMemo(
    () => ["All", ...new Set(applications.map((application) => application.category))],
    [applications],
  );

  const filtered = useMemo(() => applications.filter((application) => {
    if (category !== "All" && application.category !== category) return false;
    if (tab === "installed") return application.installed;
    if (tab === "available") return !application.installed && application.state === "available";
    if (tab === "updatable") return application.state === "update-available";
    return true;
  }), [applications, category, tab]);

  const installedCount = applications.filter((application) => application.installed).length;
  const updatableCount = applications.filter((application) => application.state === "update-available").length;
  const showError = connectionError || isError;

  return (
    <div className="page application-center-page">
      <PageTitle title="Application Center" description="Explore, install and configure the applications available in this demonstration workspace." />
      <div className="demo-banner">
        <span className="demo-banner__dot" />
        <p><strong>Mock application catalog.</strong> Installing, updating or removing an application changes demonstration navigation only. No real modules or data are changed.</p>
        <button type="button" className="demo-banner__control" onClick={() => setConnectionError((value) => !value)}>
          {connectionError ? "Clear connection issue" : "Simulate connection issue"}
        </button>
      </div>

      <section className="configuration-panel" aria-label="Business configuration">
        <div className="configuration-panel__header">
          <div>
            <h2>Business configuration</h2>
            <p>{configuration?.description}</p>
          </div>
          <Badge tone="sky">{configuration?.businessType ?? "Workspace"}</Badge>
        </div>
        <div className="configuration-options" role="group" aria-label="Choose a demonstration business">
          {configurations.map((item) => {
            const company = companies.find((record) => record.id === item.companyId);
            return (
              <button
                className={`configuration-option ${item.companyId === companyId ? "is-active" : ""}`}
                type="button"
                key={item.companyId}
                aria-pressed={item.companyId === companyId}
                onClick={() => setCompanyId(item.companyId)}
              >
                <span className="configuration-option__name">{company?.name ?? item.name}</span>
                <span>{item.businessType}</span>
                <small>{item.applicationIds.length} enabled applications</small>
              </button>
            );
          })}
        </div>
      </section>

      <section className="app-catalog" aria-label="Application catalog">
        <div className="app-catalog__heading">
          <div>
            <h2>Catalog</h2>
            <p>{installedCount} installed{updatableCount > 0 ? ` · ${updatableCount} updates available` : ""}</p>
          </div>
          <Link className="button button--secondary button--sm" to="/">Return to overview</Link>
        </div>

        <div className="app-catalog__filters" role="group" aria-label="Catalog filters">
          <div className="segmented" role="tablist" aria-label="Application status">
            {tabs.map((item) => (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={tab === item.id}
                className={`segmented__item ${tab === item.id ? "is-active" : ""}`}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="app-catalog__categories" role="group" aria-label="Application category">
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={category === item}
                className={`chip ${category === item ? "is-active" : ""}`}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <span className="app-catalog__hint">Use global search (Ctrl+K) to find any application.</span>
        </div>

        {showError ? (
          <AlertState
            title="Connection unavailable"
            message="The mock catalog could not be loaded. Retry to continue."
          />
        ) : isLoading ? (
          <div className="app-catalog__grid" aria-busy="true" aria-label="Loading applications">
            {Array.from({ length: 6 }, (_, index) => (
              <div className="app-card app-card--loading" key={index}>
                <Skeleton className="skeleton--icon" />
                <Skeleton className="skeleton--line" />
                <Skeleton className="skeleton--line" />
                <Skeleton className="skeleton--line skeleton--short" />
              </div>
            ))}
          </div>
        ) : applications.length === 0 ? (
          <EmptyState title="No applications in the catalog" description="The catalog is empty for this company. Try another configuration." />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No matching applications"
            description="No applications match these filters. Change the status tab or category to see more."
            action={<Button variant="secondary" onClick={() => { setTab("all"); setCategory("All"); }}>Clear filters</Button>}
          />
        ) : (
          <div className="app-catalog__grid">
            {filtered.map((application) => (
              <ApplicationCard
                key={application.id}
                application={application}
                companyId={companyId}
                role={role}
                onAction={(kind, selected) => setDialog({ kind, application: selected })}
              />
            ))}
          </div>
        )}
      </section>

      {dialog && (
        <LifecycleDialog
          kind={dialog.kind}
          application={dialog.application}
          open
          onOpenChange={(open) => { if (!open) setDialog(null); }}
          companyId={companyId}
          role={role}
          onComplete={() => { void refetch(); }}
        />
      )}
    </div>
  );
}
