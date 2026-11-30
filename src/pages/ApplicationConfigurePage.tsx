import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { useProviders } from "../app/AppProviders";
import { AlertState, Badge, Checkbox, EmptyState, Skeleton, Toggle } from "../components/ui/Primitives";
import { PageTitle } from "../layouts/AppShell";
import { useWorkspace } from "../features/workspace/WorkspaceProvider";
import { AppIcon } from "../applications/ui";
import { canConfigureApplication, type ApplicationSettingDefinition } from "../applications/contracts";

const SETTINGS_STORAGE_KEY = "quanlinx.mock-app-settings.v1";
const PREVIEW_APPLICATION_IDS = new Set(["sales", "inventory", "accounting", "manufacturing"]);

type SettingValues = Record<string, boolean>;

function loadValues(applicationId: string): SettingValues {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, SettingValues>;
    return parsed[applicationId] ?? {};
  } catch {
    return {};
  }
}

function saveValues(applicationId: string, values: SettingValues) {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) as Record<string, SettingValues> : {};
    parsed[applicationId] = values;
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Mock settings persist only when browser storage is available.
  }
}

function settingId(applicationId: string, definition: ApplicationSettingDefinition, index: number) {
  return `${applicationId}:${definition.id}:${index}`;
}

export function ApplicationConfigurePage() {
  const { applicationId = "" } = useParams();
  const providers = useProviders();
  const { companyId } = useWorkspace();
  const [values, setValues] = useState<SettingValues>(() => loadValues(applicationId));

  const { data: user } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  const { data: application, isLoading, isError } = useQuery({
    queryKey: ["applications", applicationId, companyId, user?.role],
    queryFn: () => providers.applications.getApplication(applicationId, companyId, user?.role),
  });

  function update(id: string, enabled: boolean) {
    setValues((current) => {
      const next = { ...current, [id]: enabled };
      saveValues(applicationId, next);
      return next;
    });
  }

  if (isLoading) {
    return <div className="page application-configure-page" aria-busy="true"><Skeleton className="skeleton--line" /><Skeleton className="skeleton--block" /></div>;
  }

  if (isError || !application) {
    return (
      <div className="page application-configure-page">
        <PageTitle title="Configuration preview" description="This application is not available." />
        <EmptyState title="Application not found" description="Return to the catalog to choose another application." action={<Link className="button button--primary" to="/apps">Back to Application Center</Link>} />
      </div>
    );
  }

  const allowed = application.installed && canConfigureApplication(application, user?.role);
  const hasPreview = allowed && PREVIEW_APPLICATION_IDS.has(application.id);

  return (
    <div className="page application-configure-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/apps">Application Center</Link><span aria-hidden="true">/</span>
        <Link to={`/apps/${application.id}`}>{application.name}</Link><span aria-hidden="true">/</span><span>Configure</span>
      </nav>
      <PageTitle title={`Configure ${application.name}`} description="A preview of installation-level settings. No real Settings Center or backend configuration is involved." />

      {!allowed && (
        <AlertState
          title={application.installed ? "Restricted administration access" : "Application not installed"}
          message={application.installed ? "Your role cannot configure this application. Ask a workspace administrator." : "Install this application before reviewing its configuration."}
        />
      )}
      {allowed && !hasPreview && (
        <AlertState
          title="Configuration access"
          message="This application is installed and configurable through its metadata route. Detailed settings previews are planned for the Settings Center in Phase 07."
        />
      )}

      <header className="app-config__hero">
        <AppIcon application={application} size={26} />
        <div>
          <h2>{application.name}</h2>
          <p>Version {application.installedVersion ?? application.version} · {application.publisher}</p>
        </div>
        <Badge tone={hasPreview ? "sage" : "neutral"}>{hasPreview ? "Preview only" : "Configure access"}</Badge>
      </header>

      {hasPreview && (<>
      <div className="demo-banner">
        <span className="demo-banner__dot" />
        <p><strong>Company-specific settings.</strong> These toggles are stored in this browser only and never change real company or user data.</p>
        <span>Mock environment</span>
      </div>

      <div className="app-config__grid">
        {application.settings.map((definition, index) => {
          const id = settingId(application.id, definition, index);
          return (
            <section className="surface app-config__section" key={definition.id} aria-labelledby={`setting-${definition.id}`}>
              <h3 id={`setting-${definition.id}`}>{definition.label}</h3>
              <p>{definition.description}</p>
              <div className="app-config__options">
                {definition.preview.map((option, optionIndex) => {
                  const optionId = `${id}:${optionIndex}`;
                  const enabled = values[optionId] ?? (optionIndex === 0);
                  return (
                    <div className="app-config__option" key={option}>
                      {optionIndex === 0
                        ? <Toggle label={option} checked={enabled} disabled={!allowed} onChange={(next) => update(optionId, next)} />
                        : <Checkbox label={option} checked={enabled} disabled={!allowed} onChange={(next) => update(optionId, next)} />}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      </>)}

      <div className="app-detail__actions">
        <Link className="button button--secondary" to={`/apps/${application.id}`}>Back to details</Link>
        <Link className="button button--ghost" to="/apps">Back to catalog</Link>
      </div>
    </div>
  );
}
