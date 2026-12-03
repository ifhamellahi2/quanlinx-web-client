import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Search01Icon } from "@hugeicons/core-free-icons";
import { useProviders } from "../app/AppProviders";
import { AlertState, Badge, Button, EmptyState, Skeleton } from "../components/ui/Primitives";
import { Icon } from "../components/ui/Icon";
import { PageTitle } from "../layouts/AppShell";
import { useWorkspace } from "../features/workspace/WorkspaceProvider";
import { ApplicationCard, LifecycleDialog } from "../applications/ui";
import { SettingsLayout } from "../settings/SettingsNavigation";
import type { SettingsCategory } from "../settings/contracts";
import type { ApplicationCatalogEntry, ApplicationOperationKind } from "../applications/contracts";

type CatalogTab = "all" | "installed" | "available" | "updatable";

const tabs: Array<{ id: CatalogTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "installed", label: "Installed" },
  { id: "available", label: "Available" },
  { id: "updatable", label: "Updates" },
];

const EMPTY_CATEGORIES: SettingsCategory[] = [];

export function ApplicationCenterPage() {
  const providers = useProviders();
  const { companyId } = useWorkspace();
  const [tab, setTab] = useState<CatalogTab>("all");
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [connectionError, setConnectionError] = useState(false);
  const [dialog, setDialog] = useState<{ kind: ApplicationOperationKind; application: ApplicationCatalogEntry } | null>(null);

  const { data: user } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  const role = user?.role;
  const { data: settingsCategories = EMPTY_CATEGORIES } = useQuery({
    queryKey: ["settings-categories", companyId, role],
    queryFn: () => providers.settingsCenter.listCategories({ companyId, userId: user?.id ?? "user-demo", role }),
  });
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

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return applications.filter((application) => {
      if (category !== "All" && application.category !== category) return false;
      if (needle && !`${application.name} ${application.description} ${application.category} ${application.publisher}`.toLowerCase().includes(needle)) return false;
      if (tab === "installed") return application.installed;
      if (tab === "available") return !application.installed && application.state === "available";
      if (tab === "updatable") return application.state === "update-available";
      return true;
    });
  }, [applications, category, query, tab]);

  const installedCount = applications.filter((application) => application.installed).length;
  const updatableCount = applications.filter((application) => application.state === "update-available").length;
  const showError = connectionError || isError;

  return (
    <div className="page application-center-page">
      <PageTitle
        title="Application Center"
        description="Explore, install and configure the applications available in this demonstration workspace."
        actions={<Link className="button button--secondary button--sm" to="/settings">Back to settings</Link>}
      />

      <SettingsLayout categories={settingsCategories} role={role} pathname="/apps">
        <section className="app-catalog" aria-label="Application catalog">
          <div className="app-catalog__heading">
            <div>
              <h2>Catalog</h2>
              <p>{installedCount} installed{updatableCount > 0 ? ` · ${updatableCount} update${updatableCount === 1 ? "" : "s"} available` : ""}</p>
            </div>
            <Badge tone="neutral">Mock catalog</Badge>
          </div>

          <div className="app-catalog__filters" role="group" aria-label="Catalog filters">
            <label className="app-catalog__search">
              <Icon icon={Search01Icon} size={16} strokeWidth={1.7} />
              <input
                type="search"
                value={query}
                placeholder="Search applications"
                aria-label="Search applications"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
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
          </div>

          {showError ? (
            <div className="app-catalog__error">
              <AlertState
                title="Connection unavailable"
                message="The mock catalog could not be loaded. Retry to continue."
              />
              <Button variant="secondary" onClick={() => { setConnectionError(false); void refetch(); }}>Retry</Button>
            </div>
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
            <EmptyState title="No applications in the catalog" description="The catalog is empty for this company. Try another workspace." />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No matching applications"
              description="No applications match this search or filter. Clear them to see more."
              action={<Button variant="secondary" onClick={() => { setTab("all"); setCategory("All"); setQuery(""); }}>Clear filters</Button>}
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

          <details className="app-catalog__development">
            <summary>Development tools</summary>
            <p>Installing, updating or removing an application changes demonstration navigation and settings only. No real modules or data are changed.</p>
            <button type="button" className="button button--secondary button--sm" onClick={() => setConnectionError((value) => !value)}>
              {connectionError ? "Clear connection issue" : "Simulate connection issue"}
            </button>
          </details>
        </section>
      </SettingsLayout>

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
