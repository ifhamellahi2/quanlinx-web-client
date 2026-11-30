import { applicationCatalog, applicationCatalogById } from "./catalog";
import {
  APPLICATION_ROLES,
  isInstalledState,
  type ApplicationCatalogEntry,
  type ApplicationLifecycleState,
  type ApplicationMetadata,
  type ApplicationStateRecord,
} from "./contracts";
import { workspaceConfigurations } from "./workspace-seed";

const STORAGE_KEY = "quanlinx.mock-applications.v1";
const ENGINE_SHARED_APPS = ["employees", "studio"];
const COMPANIES = workspaceConfigurations.map((configuration) => configuration.companyId);

interface ApplicationStateSnapshot {
  version: 1;
  companies: Record<string, Record<string, ApplicationStateRecord>>;
}

function compatibilityState(application: ApplicationMetadata, companyId: string): ApplicationLifecycleState | undefined {
  if (application.compatibility.incompatibleCompanies?.includes(companyId)) return "incompatible";
  if (application.compatibility.supportedCompanies && !application.compatibility.supportedCompanies.includes(companyId)) return "unavailable";
  return undefined;
}

function initialRecord(application: ApplicationMetadata, companyId: string): ApplicationStateRecord {
  const configured = workspaceConfigurations
    .find((configuration) => configuration.companyId === companyId)
    ?.applicationIds.includes(application.id);
  const shared = application.platform || ENGINE_SHARED_APPS.includes(application.id);
  const seeded = Boolean(configured || shared);
  const blocked = compatibilityState(application, companyId);
  if (blocked) {
    return { state: blocked, companyEnabled: false };
  }
  if (seeded) {
    const state = application.initialState === "installed" || application.initialState === "update-available"
      ? application.initialState
      : "installed";
    return { state, installedVersion: application.version, companyEnabled: true, updatedAt: "Seeded demo state" };
  }
  return { state: "available", companyEnabled: false };
}

function createInitialSnapshot(): ApplicationStateSnapshot {
  const companies: Record<string, Record<string, ApplicationStateRecord>> = {};
  for (const companyId of COMPANIES) {
    companies[companyId] = {};
    for (const application of applicationCatalog) {
      companies[companyId][application.id] = initialRecord(application, companyId);
    }
  }
  return { version: 1, companies };
}

function normalizeState(state: ApplicationLifecycleState, record: ApplicationStateRecord): ApplicationStateRecord {
  if (state === "installing") {
    return isInstalledState(record.state)
      ? { ...record, state: "installed" }
      : { ...record, state: "available", installedVersion: undefined, companyEnabled: false };
  }
  if (state === "updating") return { ...record, state: "installed" };
  if (state === "uninstalling") return { ...record, state: "available", installedVersion: undefined, companyEnabled: false };
  return { ...record, state };
}

function loadSnapshot(): ApplicationStateSnapshot {
  const base = createInitialSnapshot();
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return base;
    const parsed = JSON.parse(stored) as Partial<ApplicationStateSnapshot>;
    if (parsed.version !== 1 || !parsed.companies) return base;
    for (const [companyId, records] of Object.entries(parsed.companies)) {
      if (!base.companies[companyId]) continue;
      for (const [applicationId, record] of Object.entries(records ?? {})) {
        const metadata = applicationCatalogById.get(applicationId);
        if (!metadata || !record || !record.state) continue;
        base.companies[companyId][applicationId] = normalizeState(record.state, {
          state: record.state,
          installedVersion: record.installedVersion,
          companyEnabled: Boolean(record.companyEnabled),
          lastError: record.lastError,
          updatedAt: record.updatedAt,
        });
      }
    }
    return base;
  } catch {
    return base;
  }
}

let snapshot = loadSnapshot();

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Mock persistence is optional; in-memory state still works when storage is unavailable.
  }
}

export function resetApplicationState() {
  snapshot = createInitialSnapshot();
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore unavailable storage; the in-memory snapshot has already been reset.
  }
}

export function getApplicationState(companyId: string, applicationId: string): ApplicationStateRecord {
  const company = snapshot.companies[companyId] ?? {};
  const record = company[applicationId] ?? { state: "available", companyEnabled: false };
  return { ...record };
}

export function setApplicationState(
  companyId: string,
  applicationId: string,
  patch: Partial<ApplicationStateRecord>,
): ApplicationStateRecord {
  const current = getApplicationState(companyId, applicationId);
  const next = { ...current, ...patch, updatedAt: "Just now" };
  snapshot.companies[companyId] = { ...snapshot.companies[companyId], [applicationId]: next };
  persist();
  return { ...next };
}

export function getConfiguredApplicationIds(companyId: string): string[] {
  const configured = workspaceConfigurations
    .find((configuration) => configuration.companyId === companyId)
    ?.applicationIds ?? [];
  const ids = new Set(configured);
  for (const application of applicationCatalog) {
    const record = getApplicationState(companyId, application.id);
    if (record.companyEnabled && isInstalledState(record.state)) ids.add(application.id);
    else ids.delete(application.id);
  }
  return [...ids];
}

export function toApplicationCatalogEntry(
  application: ApplicationMetadata,
  companyId: string,
  role?: string,
): ApplicationCatalogEntry {
  const record = getApplicationState(companyId, application.id);
  const blocked = compatibilityState(application, companyId);
  const state = blocked && !isInstalledState(record.state) ? blocked : record.state;
  const installed = isInstalledState(state) && !blocked;
  const companyEnabled = installed && record.companyEnabled;
  const accessible = companyEnabled && Boolean(role && application.permissionRequirements.navigationRoles.includes(role));
  return {
    ...application,
    enabled: companyEnabled,
    installed,
    accessible,
    state,
    installedVersion: record.installedVersion,
    companyEnabled: record.companyEnabled,
  };
}

export function snapshotApplicationState(): ApplicationStateSnapshot {
  return JSON.parse(JSON.stringify(snapshot)) as ApplicationStateSnapshot;
}

export function allRoles() {
  return [APPLICATION_ROLES.admin, APPLICATION_ROLES.member];
}
