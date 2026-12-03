import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { useProviders } from "../app/AppProviders";
import { AlertState, Badge, Button, EmptyState, Skeleton } from "../components/ui/Primitives";
import { PageTitle } from "../layouts/AppShell";
import { useWorkspace } from "../features/workspace/WorkspaceProvider";
import { AppIcon, LifecycleDialog, StatusBadge, useApplicationActions } from "../applications/ui";
import { SettingsArea } from "../settings/SettingsNavigation";
import { canConfigureApplication, canManageApplication, type ApplicationCatalogEntry, type ApplicationOperationKind } from "../applications/contracts";

export function ApplicationDetailPage() {
  const { applicationId = "" } = useParams();
  const providers = useProviders();
  const { companyId } = useWorkspace();
  const { refresh } = useApplicationActions();
  const [dialog, setDialog] = useState<{ kind: ApplicationOperationKind; application: ApplicationCatalogEntry } | null>(null);

  const { data: user } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  const role = user?.role;
  const { data: application, isLoading, isError } = useQuery({
    queryKey: ["applications", applicationId, companyId, role],
    queryFn: () => providers.applications.getApplication(applicationId, companyId, role),
  });
  const { data: dependencies } = useQuery({
    queryKey: ["application-dependencies", applicationId, companyId],
    queryFn: () => providers.applications.getDependencies(applicationId, companyId),
    enabled: Boolean(application),
  });

  if (isLoading) {
    return (
      <div className="page application-detail-page" aria-busy="true">
        <Skeleton className="skeleton--line" />
        <Skeleton className="skeleton--line skeleton--short" />
        <Skeleton className="skeleton--block" />
      </div>
    );
  }

  if (isError || !application) {
    return (
      <div className="page application-detail-page">
        <PageTitle title="Application not found" description="This application is not available in the catalog." />
        <EmptyState title="Application not found" description="Return to the catalog to choose another application." action={<Link className="button button--primary" to="/apps">Back to Application Center</Link>} />
      </div>
    );
  }

  const canUpdate = application.state === "update-available" && canManageApplication(application, role, "update");
  const canInstall = !application.installed && canManageApplication(application, role, "install");
  const canUninstall = application.installed && canManageApplication(application, role, "uninstall") && !application.platform;
  const canConfigure = application.installed && canConfigureApplication(application, role);

  return (
    <div className="page application-detail-page">
      <SettingsArea>
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/apps">Application Center</Link><span aria-hidden="true">/</span><span>{application.name}</span>
      </nav>
      <header className="app-detail__hero">
        <AppIcon application={application} size={30} />
        <div className="app-detail__heading">
          <div className="app-detail__title-row">
            <h1>{application.name}</h1>
            <StatusBadge state={application.state} />
          </div>
          <p>{application.description}</p>
          <div className="app-detail__meta">
            <span>{application.category}</span>
            <span>Version {application.installedVersion ?? application.version}</span>
            <span>{application.publisher}</span>
          </div>
        </div>
      </header>

      {application.state === "update-available" && (
        <AlertState title="Update available" message={`Version ${application.availableVersion} includes: ${application.releaseNotes.join(" · ")}.`} />
      )}
      {(application.state === "installation-failed" || application.state === "update-failed" || application.state === "uninstallation-failed") && (
        <AlertState title="Last operation failed" message={application.compatibility.notes} />
      )}

      <div className="app-detail__actions">
        {canInstall && <Button onClick={() => setDialog({ kind: "install", application })}>Install application</Button>}
        {canUpdate && <Button onClick={() => setDialog({ kind: "update", application })}>Update to {application.availableVersion}</Button>}
        {canConfigure && <Link className="button button--secondary" to={`/apps/${application.id}/configure`}>Open configuration</Link>}
        {canUninstall && <Button variant="secondary" onClick={() => setDialog({ kind: "uninstall", application })}>Remove application</Button>}
        <Link className="button button--ghost" to="/apps">Back to catalog</Link>
      </div>

      <div className="app-detail__grid">
        <section className="surface app-detail__section" aria-labelledby="app-detail-overview">
          <h2 id="app-detail-overview">About</h2>
          <p>{application.description}</p>
          <dl className="detail-list">
            <div><dt>Category</dt><dd>{application.category}</dd></div>
            <div><dt>Publisher</dt><dd>{application.publisher}</dd></div>
            <div><dt>Installed version</dt><dd>{application.installedVersion ?? "Not installed"}</dd></div>
            <div><dt>Available version</dt><dd>{application.availableVersion}</dd></div>
            <div><dt>Installation status</dt><dd>{application.state.replaceAll("-", " ")}</dd></div>
            <div><dt>Supported models</dt><dd>{application.supportedModels.length ? application.supportedModels.join(", ") : "None"}</dd></div>
            <div><dt>Views</dt><dd>{application.views.length ? application.views.join(", ") : "None"}</dd></div>
          </dl>
        </section>

        <section className="surface app-detail__section" aria-labelledby="app-detail-features">
          <h2 id="app-detail-features">Features</h2>
          <ul className="feature-list">
            {application.features.map((feature) => (
              <li key={feature.id}>
                <strong>{feature.label}</strong>
                <span>{feature.description}</span>
                <Badge tone={feature.enabledByDefault ? "sage" : "neutral"}>{feature.enabledByDefault ? "On by default" : "Optional"}</Badge>
              </li>
            ))}
          </ul>
        </section>

        <section className="surface app-detail__section" aria-labelledby="app-detail-dependencies">
          <h2 id="app-detail-dependencies">Dependencies</h2>
          {dependencies && dependencies.required.length + dependencies.optional.length > 0 ? (
            <ul className="dependency-list">
              {[...dependencies.required, ...dependencies.optional].map((dependency) => (
                <li key={dependency.id}>
                  <strong>{dependency.name}</strong>
                  <span>{dependency.type === "required" ? "Required" : "Optional"} · {dependency.installed ? "Installed" : "Not installed"}{dependency.incompatible ? " · Incompatible" : ""}</span>
                </li>
              ))}
            </ul>
          ) : <p className="muted">No dependencies.</p>}
          {Boolean(dependencies?.dependents.length) && (
            <>
              <h3>Required by</h3>
              <ul className="bullet-list">{dependencies!.dependents.map((entry) => <li key={entry.id}>{entry.name}</li>)}</ul>
            </>
          )}
          {Boolean(dependencies?.circular.length) && (
            <AlertState title="Circular dependency" message={dependencies!.circular.join(" → ")} />
          )}
        </section>

        <section className="surface app-detail__section" aria-labelledby="app-detail-compatibility">
          <h2 id="app-detail-compatibility">Compatibility</h2>
          <dl className="detail-list">
            <div><dt>Minimum client</dt><dd>{application.compatibility.minClientVersion}</dd></div>
            <div><dt>Supported companies</dt><dd>{application.compatibility.supportedCompanies?.join(", ") ?? "All demo companies"}</dd></div>
          </dl>
          <p>{application.compatibility.notes}</p>
          {Boolean(application.compatibilityWarnings.length) && (
            <AlertState title="Compatibility warnings" message={application.compatibilityWarnings.join(" ")} />
          )}
        </section>

        <section className="surface app-detail__section" aria-labelledby="app-detail-updates">
          <h2 id="app-detail-updates">Updates</h2>
          <p>Current version {application.installedVersion ?? application.version}. Available version {application.availableVersion}.</p>
          <ul className="bullet-list">{application.releaseNotes.map((note) => <li key={note}>{note}</li>)}</ul>
        </section>

        <section className="surface app-detail__section" aria-labelledby="app-detail-permissions">
          <h2 id="app-detail-permissions">Access</h2>
          <p>Installation, feature enablement and user permissions are separate in this demo.</p>
          <dl className="detail-list">
            <div><dt>Install</dt><dd>{application.permissionRequirements.installRoles.join(", ")}</dd></div>
            <div><dt>Configure</dt><dd>{application.permissionRequirements.configureRoles.join(", ")}</dd></div>
            <div><dt>Navigation</dt><dd>{application.permissionRequirements.navigationRoles.join(", ")}</dd></div>
          </dl>
        </section>
      </div>

      {dialog && (
        <LifecycleDialog
          kind={dialog.kind}
          application={dialog.application}
          open
          onOpenChange={(open) => { if (!open) setDialog(null); }}
          companyId={companyId}
          role={role}
          onComplete={() => { void refresh(); }}
        />
      )}
      </SettingsArea>
    </div>
  );
}
