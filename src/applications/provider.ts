import { applicationCatalog, applicationCatalogById } from "./catalog";
import {
  APPLICATION_ROLES,
  canManageApplication,
  isInstalledState,
  isBusyState,
  type ApplicationCatalogEntry,
  type ApplicationCatalogProvider,
  type ApplicationOperationKind,
  type ApplicationOperationOptions,
  type ApplicationOperationResult,
} from "./contracts";
import { createInstallationPlan, resolveDependencyReport } from "./dependencies";
import { getApplicationState, resetApplicationState, setApplicationState, toApplicationCatalogEntry } from "./state";

function failure(kind: ApplicationOperationKind, message: string): ApplicationOperationResult {
  return { status: "failure", kind, message, addedApplicationIds: [], removedApplicationIds: [] };
}

function resolveRole(role?: string) {
  return role ?? APPLICATION_ROLES.admin;
}

export function createApplicationCatalogProvider(): ApplicationCatalogProvider {
  function view(id: string, companyId: string, role?: string): ApplicationCatalogEntry {
    const metadata = applicationCatalogById.get(id);
    if (!metadata) throw new Error(`Unknown application '${id}'.`);
    return toApplicationCatalogEntry(metadata, companyId, resolveRole(role));
  }

  return {
    async listApplications(companyId = "company-1", role) {
      return applicationCatalog.map((metadata) => toApplicationCatalogEntry(metadata, companyId, resolveRole(role)));
    },
    async getApplication(id, companyId = "company-1", role) {
      return view(id, companyId, role);
    },
    async getDependencies(id, companyId = "company-1") {
      return resolveDependencyReport(id, companyId);
    },
    async planInstallation(id, companyId = "company-1", role) {
      const plan = createInstallationPlan(id, companyId);
      const activeRole = resolveRole(role);
      const metadata = applicationCatalogById.get(id);
      if (metadata && !canManageApplication(metadata, activeRole, "install")) {
        return { ...plan, confirmed: false, warnings: [...plan.warnings, "Your role cannot manage this application."] };
      }
      return plan;
    },
    async install(id, companyId = "company-1", role, options: ApplicationOperationOptions = {}) {
      const metadata = applicationCatalogById.get(id);
      if (!metadata) return failure("install", `Unknown application '${id}'.`);
      const activeRole = resolveRole(role);
      if (!canManageApplication(metadata, activeRole, "install")) {
        return failure("install", `Your role cannot install ${metadata.name}.`);
      }
      const current = view(id, companyId, activeRole);
      if (isBusyState(current.state)) return failure("install", `${metadata.name} already has an operation in progress.`);
      if (isInstalledState(current.state)) return failure("install", `${metadata.name} is already installed.`);

      const plan = createInstallationPlan(id, companyId);
      if (!plan.confirmed) return failure("install", plan.dependencyReport.reasons.join(" "));
      setApplicationState(companyId, id, { state: "installing" });
      const simulated = options.simulateFailure || metadata.installBehavior?.mockFailure;
      if (simulated) {
        const message = metadata.installBehavior?.failureMessage ?? "The mock installation failed. No workspace data was changed.";
        setApplicationState(companyId, id, { state: "installation-failed", lastError: message, companyEnabled: false });
        return { ...failure("install", message), application: view(id, companyId, activeRole) };
      }

      const addedApplicationIds = plan.addOns.map((application) => application.id);
      for (const addOn of plan.addOns) {
        setApplicationState(companyId, addOn.id, {
          state: "installed",
          installedVersion: applicationCatalogById.get(addOn.id)?.version,
          companyEnabled: options.enableForCompany !== false,
        });
      }
      setApplicationState(companyId, id, {
        state: "installed",
        installedVersion: metadata.version,
        companyEnabled: options.enableForCompany !== false,
        lastError: undefined,
      });
      const installed = view(id, companyId, activeRole);
      return {
        status: "success",
        kind: "install",
        message: `${metadata.name} was installed in the mock workspace.${addedApplicationIds.length ? ` Required applications added: ${addedApplicationIds.length}.` : ""}`,
        application: installed,
        addedApplicationIds,
        removedApplicationIds: [],
      };
    },
    async update(id, companyId = "company-1", role, options: ApplicationOperationOptions = {}) {
      const metadata = applicationCatalogById.get(id);
      if (!metadata) return failure("update", `Unknown application '${id}'.`);
      const activeRole = resolveRole(role);
      if (!canManageApplication(metadata, activeRole, "update")) return failure("update", `Your role cannot update ${metadata.name}.`);
      const current = view(id, companyId, activeRole);
      if (!isInstalledState(current.state)) return failure("update", `${metadata.name} is not installed.`);
      if (isBusyState(current.state)) return failure("update", `${metadata.name} already has an operation in progress.`);
      if (current.installedVersion === metadata.availableVersion) return failure("update", `${metadata.name} is already up to date.`);

      const report = resolveDependencyReport(id, companyId);
      if (report.blocked) return failure("update", report.reasons.join(" "));
      setApplicationState(companyId, id, { state: "updating" });
      if (options.simulateFailure) {
        const message = `The mock update for ${metadata.name} failed. The previous version remains available.`;
        setApplicationState(companyId, id, { state: "update-failed", lastError: message });
        return { ...failure("update", message), application: view(id, companyId, activeRole) };
      }
      setApplicationState(companyId, id, { state: "installed", installedVersion: metadata.availableVersion, lastError: undefined });
      return {
        status: "success",
        kind: "update",
        message: `${metadata.name} was updated to ${metadata.availableVersion} in the mock workspace.`,
        application: view(id, companyId, activeRole),
        addedApplicationIds: [],
        removedApplicationIds: [],
      };
    },
    async uninstall(id, companyId = "company-1", role, options: ApplicationOperationOptions = {}) {
      const metadata = applicationCatalogById.get(id);
      if (!metadata) return failure("uninstall", `Unknown application '${id}'.`);
      const activeRole = resolveRole(role);
      if (!canManageApplication(metadata, activeRole, "uninstall")) return failure("uninstall", `Your role cannot uninstall ${metadata.name}.`);
      if (metadata.platform) return failure("uninstall", `${metadata.name} is a platform capability and cannot be uninstalled.`);
      const current = view(id, companyId, activeRole);
      if (!isInstalledState(current.state)) return failure("uninstall", `${metadata.name} is not installed.`);
      if (isBusyState(current.state)) return failure("uninstall", `${metadata.name} already has an operation in progress.`);

      const report = resolveDependencyReport(id, companyId);
      const activeDependents = report.dependents.filter((dependent) => dependent.installed);
      if (activeDependents.length) {
        return failure("uninstall", `Remove dependent applications first: ${activeDependents.map((dependent) => dependent.name).join(", ")}.`);
      }
      setApplicationState(companyId, id, { state: "uninstalling" });
      if (options.simulateFailure) {
        const message = `The mock removal of ${metadata.name} failed. It remains installed.`;
        setApplicationState(companyId, id, { state: "uninstallation-failed", lastError: message });
        return { ...failure("uninstall", message), application: view(id, companyId, activeRole) };
      }
      setApplicationState(companyId, id, {
        state: "available",
        installedVersion: undefined,
        companyEnabled: false,
        lastError: undefined,
      });
      return {
        status: "success",
        kind: "uninstall",
        message: `${metadata.name} was removed from the mock workspace. No customer data was deleted.`,
        application: view(id, companyId, activeRole),
        addedApplicationIds: [],
        removedApplicationIds: [id],
      };
    },
    async reset() {
      resetApplicationState();
    },
  };
}

export const applicationProvider = createApplicationCatalogProvider();

export function isApplicationBusy(id: string, companyId: string) {
  return isBusyState(getApplicationState(companyId, id).state);
}
