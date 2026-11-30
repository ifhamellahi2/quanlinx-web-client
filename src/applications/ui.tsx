import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "react-router-dom";
import { useProviders, useToast } from "../app/AppProviders";
import { Icon } from "../components/ui/Icon";
import { AlertState, Badge, Button, Checkbox } from "../components/ui/Primitives";
import type { BadgeTone } from "../components/ui/Primitives";
import {
  canConfigureApplication,
  canManageApplication,
  isBusyState,
  type ApplicationCatalogEntry,
  type ApplicationDependencyReport,
  type ApplicationLifecycleState,
  type ApplicationOperationKind,
  type ApplicationOperationResult,
  type ApplicationPlan,
} from "./contracts";
import { iconForApplication } from "./icons";

const statusLabels: Record<ApplicationLifecycleState, string> = {
  available: "Available",
  installed: "Installed",
  installing: "Installing",
  "installation-failed": "Installation failed",
  "update-available": "Update available",
  updating: "Updating",
  "update-failed": "Update failed",
  uninstalling: "Uninstalling",
  "uninstallation-failed": "Uninstallation failed",
  unavailable: "Unavailable",
  incompatible: "Incompatible",
};

const statusTones: Record<ApplicationLifecycleState, BadgeTone> = {
  available: "neutral",
  installed: "success",
  installing: "sky",
  "installation-failed": "danger",
  "update-available": "amber",
  updating: "sky",
  "update-failed": "danger",
  uninstalling: "sky",
  "uninstallation-failed": "danger",
  unavailable: "neutral",
  incompatible: "danger",
};

export function StatusBadge({ state }: { state: ApplicationLifecycleState }) {
  return <Badge tone={statusTones[state]}>{statusLabels[state]}</Badge>;
}

export function AppIcon({ application, size = 22 }: { application: Pick<ApplicationCatalogEntry, "id" | "icon" | "accent">; size?: number }) {
  return (
    <span className={`app-icon app-icon--${application.accent}`} aria-hidden="true">
      <Icon icon={iconForApplication(application.id, application.icon)} size={size} strokeWidth={1.6} />
    </span>
  );
}

export function useApplicationActions() {
  const providers = useProviders();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const refresh = useCallback(() => {
    queryClient.invalidateQueries();
  }, [queryClient]);

  const run = useCallback(async (
    kind: ApplicationOperationKind,
    id: string,
    companyId: string,
    role?: string,
    options?: { simulateFailure?: boolean },
  ) => {
    const result = await providers.applications[kind](id, companyId, role, options);
    if (result.status !== "cancelled") {
      refresh();
      const tone = result.status === "success" ? "Success" : "Unable to complete";
      showToast(tone, result.message);
    }
    return result;
  }, [providers, refresh, showToast]);

  return { run, refresh };
}

export interface ApplicationCardProps {
  application: ApplicationCatalogEntry;
  companyId: string;
  role?: string;
  onAction: (kind: ApplicationOperationKind, application: ApplicationCatalogEntry) => void;
}

export function ApplicationCard({ application, companyId, role, onAction }: ApplicationCardProps) {
  const busy = isBusyState(application.state);
  const canInstall = canManageApplication(application, role, "install");
  const canUpdate = canManageApplication(application, role, "update");
  const canConfigure = canConfigureApplication(application, role);
  const installed = application.installed;

  return (
    <article className={`app-card app-card--${application.accent}`} aria-labelledby={`app-card-${application.id}`}>
      <AppIcon application={application} />
      <div className="app-card__body">
        <div className="app-card__heading">
          <h3 id={`app-card-${application.id}`}>{application.name}</h3>
          <StatusBadge state={application.state} />
        </div>
        <p className="app-card__category">{application.category} · {application.publisher}</p>
        <p className="app-card__description">{application.description}</p>
      </div>
      <div className="app-card__footer">
        <span className="app-card__version">v{installed ? (application.installedVersion ?? application.version) : application.availableVersion}</span>
        <div className="app-card__actions">
          <Link className="button button--ghost button--sm" to={`/apps/${application.id}`}>Details</Link>
          {installed && canConfigure && <Link className="button button--secondary button--sm" to={`/apps/${application.id}/configure`}>Configure</Link>}
          {busy && <Button variant="secondary" loading disabled>Working</Button>}
          {!busy && application.state === "update-available" && canUpdate && (
            <Button variant="primary" className="button--sm" onClick={() => onAction("update", application)}>Update</Button>
          )}
          {!busy && !installed && (application.state === "available" || application.state === "installation-failed") && canInstall && (
            <Button variant="primary" className="button--sm" onClick={() => onAction("install", application)}>Install</Button>
          )}
          {!busy && !installed && !canInstall && <span className="app-card__restricted">Restricted</span>}
          {!busy && !installed && (application.state === "unavailable" || application.state === "incompatible") && (
            <span className="app-card__restricted">Not for this company</span>
          )}
        </div>
      </div>
      <span className="sr-only">Company {companyId}</span>
    </article>
  );
}

interface LifecycleDialogProps {
  kind: ApplicationOperationKind | null;
  application: ApplicationCatalogEntry | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  role?: string;
  onComplete?: (result: ApplicationOperationResult) => void;
}

export function LifecycleDialog({
  kind, application, open, onOpenChange, companyId, role, onComplete,
}: LifecycleDialogProps) {
  const providers = useProviders();
  const { run } = useApplicationActions();
  const [phase, setPhase] = useState<"review" | "progress" | "result">("review");
  const [result, setResult] = useState<ApplicationOperationResult | null>(null);
  const [plan, setPlan] = useState<ApplicationPlan | null>(null);
  const [report, setReport] = useState<ApplicationDependencyReport | null>(null);
  const [finalConfirm, setFinalConfirm] = useState(false);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [busy, setBusy] = useState(false);
  const timerRef = useRef<number | null>(null);
  const cancelRef = useRef(false);

  useEffect(() => {
    if (!open || !application || !kind) return;
    setPhase("review");
    setResult(null);
    setPlan(null);
    setReport(null);
    setFinalConfirm(false);
    setSimulateFailure(false);
    setBusy(false);
    cancelRef.current = false;
    if (kind === "install") {
      providers.applications.planInstallation(application.id, companyId, role).then(setPlan).catch(() => setPlan(null));
    }
    if (kind === "uninstall") {
      providers.applications.getDependencies(application.id, companyId).then(setReport).catch(() => setReport(null));
    }
  }, [open, application?.id, kind, companyId, role, providers]);

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const close = useCallback((next: boolean) => {
    if (busy && !next) {
      cancelRef.current = true;
      if (timerRef.current) window.clearTimeout(timerRef.current);
    }
    setBusy(false);
    onOpenChange(next);
  }, [busy, onOpenChange]);

  async function confirm() {
    if (!application || !kind || busy) return;
    cancelRef.current = false;
    setBusy(true);
    setPhase("progress");
    timerRef.current = window.setTimeout(async () => {
      if (cancelRef.current) return;
      const next = await run(kind, application.id, companyId, role, { simulateFailure });
      if (cancelRef.current) return;
      setResult(next);
      setPhase("result");
      setBusy(false);
      onComplete?.(next);
    }, 750);
  }

  function cancel() {
    cancelRef.current = true;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setBusy(false);
    setPhase("result");
    setResult({
      status: "cancelled",
      kind: kind ?? "install",
      message: "Operation cancelled. Nothing was changed.",
      addedApplicationIds: [],
      removedApplicationIds: [],
    });
  }

  const title = kind === "install" ? `Install ${application?.name ?? "application"}`
    : kind === "update" ? `Update ${application?.name ?? "application"}`
      : `Remove ${application?.name ?? "application"}`;
  const restricted = application && kind && !canManageApplication(application, role, kind);
  const activeDependents = report?.dependents.filter((dependent) => dependent.installed) ?? [];
  const blocked = kind === "uninstall" && Boolean(application?.platform || activeDependents.length);

  return (
    <Dialog.Root open={open} onOpenChange={close}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content application-dialog" aria-describedby="application-dialog-description">
          <Dialog.Title className="dialog-title">{title}</Dialog.Title>
          <Dialog.Description className="dialog-description" id="application-dialog-description">
            Mock lifecycle preview. No real modules, data or permissions are changed.
          </Dialog.Description>

          {phase === "review" && (
            <div className="application-dialog__body">
              {restricted && (
                <AlertState title="Restricted administration access" message="Your role cannot manage this application. Ask a workspace administrator." />
              )}

              {kind === "install" && application && !restricted && (
                <>
                  <p>{application.description}</p>
                  <h4>Requirements</h4>
                  {plan?.dependencyReport.required.length
                    ? <ul className="dependency-list">{plan.dependencyReport.required.map((dependency) => (
                      <li key={dependency.id}>
                        <strong>{dependency.name}</strong>
                        <span>{dependency.installed ? "Installed" : "Will be added"}{dependency.minVersion ? ` · ${dependency.minVersion}+` : ""}</span>
                      </li>
                    ))}</ul>
                    : <p className="muted">No required applications.</p>}
                  {Boolean(plan?.addOns.length) && (
                    <>
                      <h4>Additional applications to install</h4>
                      <ul className="dependency-list">{plan!.addOns.map((addOn) => (
                        <li key={addOn.id}><strong>{addOn.name}</strong><span>{addOn.category}</span></li>
                      ))}</ul>
                    </>
                  )}
                  {Boolean(plan?.warnings.length) && <AlertState title="Review notes" message={plan!.warnings.join(" ")} />}
                  {plan?.dependencyReport.blocked && <AlertState title="Dependency conflict" message={plan.dependencyReport.reasons.join(" ")} />}
                </>
              )}

              {kind === "update" && application && !restricted && (
                <>
                  <p>{application.description}</p>
                  <div className="version-compare">
                    <span>Current <strong>v{application.installedVersion ?? application.version}</strong></span>
                    <span aria-hidden="true">→</span>
                    <span>Available <strong>v{application.availableVersion}</strong></span>
                  </div>
                  <h4>Release notes</h4>
                  <ul className="bullet-list">{application.releaseNotes.map((note) => <li key={note}>{note}</li>)}</ul>
                  {Boolean(application.dependencyChanges.length) && (
                    <>
                      <h4>Dependency changes</h4>
                      <ul className="bullet-list">{application.dependencyChanges.map((note) => <li key={note}>{note}</li>)}</ul>
                    </>
                  )}
                  {Boolean(application.compatibilityWarnings.length) && (
                    <AlertState title="Compatibility warning" message={application.compatibilityWarnings.join(" ")} />
                  )}
                </>
              )}

              {kind === "uninstall" && application && !restricted && (
                <>
                  <p>{application.description}</p>
                  {activeDependents.length > 0 ? (
                    <AlertState title="Removal blocked" message={`Remove dependent applications first: ${activeDependents.map((item) => item.name).join(", ")}.`} />
                  ) : application.platform ? (
                    <AlertState title="Removal blocked" message="This is a platform capability and cannot be removed." />
                  ) : (
                    <>
                      <h4>Features that will be removed</h4>
                      <ul className="bullet-list">{application.features.map((feature) => <li key={feature.id}>{feature.label} — {feature.description}</li>)}</ul>
                      <AlertState title="Data-loss warning" message="Navigation, dashboard widgets and search access will be removed. No real customer data is deleted in this demo." />
                    </>
                  )}
                </>
              )}

              {!restricted && !blocked && !(kind === "install" && plan?.dependencyReport.blocked) && (
                <Checkbox label="Simulate a failure in this demo" checked={simulateFailure} onChange={setSimulateFailure} />
              )}

              <div className="dialog-actions">
                <Button variant="secondary" onClick={() => close(false)}>Cancel</Button>
                {restricted ? (
                  <Button onClick={() => close(false)}>Done</Button>
                ) : kind === "uninstall" && !finalConfirm ? (
                  <Button disabled={blocked} onClick={() => setFinalConfirm(true)}>Review removal</Button>
                ) : (
                  <Button
                    variant={kind === "uninstall" ? "danger" : "primary"}
                    loading={busy}
                    disabled={busy || blocked || (kind === "install" && plan?.dependencyReport.blocked)}
                    onClick={confirm}
                  >
                    {kind === "install" ? "Confirm installation" : kind === "update" ? "Confirm update" : "Remove application"}
                  </Button>
                )}
              </div>
            </div>
          )}

          {phase === "progress" && (
            <div className="application-dialog__body application-dialog__progress" role="status" aria-live="polite">
              <span className="spinner spinner--large" aria-hidden="true" />
              <p>{kind === "install" ? "Preparing mock application…" : kind === "update" ? "Applying mock update…" : "Removing mock application…"}</p>
              <div className="progress-track"><span /></div>
              <Button variant="secondary" onClick={cancel}>Cancel</Button>
            </div>
          )}

          {phase === "result" && result && (
            <div className="application-dialog__body application-dialog__result" role="status">
              <AlertState
                title={result.status === "success" ? "Completed" : result.status === "cancelled" ? "Cancelled" : "Operation failed"}
                message={result.message}
              />
              {result.status === "success" && kind === "install" && application && (
                <Link className="button button--secondary" to={`/apps/${application.id}/configure`} onClick={() => close(false)}>Open configuration</Link>
              )}
              <div className="dialog-actions">
                <Button onClick={() => close(false)}>Done</Button>
              </div>
            </div>
          )}

          <Dialog.Close className="dialog-close" aria-label="Close dialog" disabled={busy}>×</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
