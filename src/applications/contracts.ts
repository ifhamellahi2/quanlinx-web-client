import type { Application, NavigationItem } from "../types/domain";

export const APPLICATION_ROLES = {
  admin: "Workspace administrator",
  member: "Workspace member",
} as const;

export type ApplicationCategory =
  | "Sales"
  | "Customer"
  | "Data"
  | "Operations"
  | "Finance"
  | "Manufacturing"
  | "People"
  | "Services"
  | "Productivity"
  | "Developer";

export type ApplicationAccent = "iris" | "sky" | "sage" | "amber" | "rose";

export type ApplicationLifecycleState =
  | "available"
  | "installed"
  | "installing"
  | "installation-failed"
  | "update-available"
  | "updating"
  | "update-failed"
  | "uninstalling"
  | "uninstallation-failed"
  | "unavailable"
  | "incompatible";

export type ApplicationDependencyType = "required" | "optional";

export interface ApplicationDependencyRequirement {
  id: string;
  type: ApplicationDependencyType;
  minVersion?: string;
  reason?: string;
}

export interface ApplicationNavigationEntry extends NavigationItem {
  requiredRoles?: string[];
  children?: ApplicationNavigationEntry[];
}

export interface ApplicationSettingDefinition {
  id: string;
  label: string;
  description: string;
  path: string;
  preview: string[];
}

export interface ApplicationFeatureDefinition {
  id: string;
  label: string;
  description: string;
  enabledByDefault: boolean;
}

export interface ApplicationCompatibility {
  minClientVersion: string;
  supportedCompanies?: string[];
  incompatibleCompanies?: string[];
  incompatibleWith?: string[];
  notes: string;
}

export interface ApplicationPermissionRequirements {
  installRoles: string[];
  updateRoles: string[];
  uninstallRoles: string[];
  configureRoles: string[];
  navigationRoles: string[];
}

export interface ApplicationInstallBehavior {
  mockFailure?: boolean;
  failureMessage?: string;
  conflictWith?: string[];
}

export interface ApplicationMetadata {
  id: string;
  name: string;
  description: string;
  category: ApplicationCategory;
  icon: string;
  accent: ApplicationAccent;
  publisher: string;
  version: string;
  availableVersion: string;
  initialState: ApplicationLifecycleState;
  platform?: boolean;
  dependencies: ApplicationDependencyRequirement[];
  supportedModels: string[];
  views: string[];
  navigation: ApplicationNavigationEntry[];
  settings: ApplicationSettingDefinition[];
  features: ApplicationFeatureDefinition[];
  compatibility: ApplicationCompatibility;
  permissionRequirements: ApplicationPermissionRequirements;
  releaseNotes: string[];
  dependencyChanges: string[];
  compatibilityWarnings: string[];
  dashboardWidgets: string[];
  installBehavior?: ApplicationInstallBehavior;
}

export interface ApplicationCatalogEntry extends Application, ApplicationMetadata {
  installed: boolean;
  accessible: boolean;
  state: ApplicationLifecycleState;
  installedVersion?: string;
  companyEnabled: boolean;
}

export interface ApplicationStateRecord {
  state: ApplicationLifecycleState;
  installedVersion?: string;
  companyEnabled: boolean;
  lastError?: string;
  updatedAt?: string;
}

export interface DependencyStatus extends ApplicationDependencyRequirement {
  name: string;
  installed: boolean;
  versionSatisfied: boolean;
  incompatible: boolean;
}

export interface ApplicationDependencyReport {
  applicationId: string;
  required: DependencyStatus[];
  optional: DependencyStatus[];
  missing: DependencyStatus[];
  installed: DependencyStatus[];
  incompatible: DependencyStatus[];
  conflicts: DependencyStatus[];
  circular: string[];
  dependents: ApplicationCatalogEntry[];
  addOns: ApplicationCatalogEntry[];
  blocked: boolean;
  reasons: string[];
}

export interface ApplicationPlan {
  applicationId: string;
  state: ApplicationLifecycleState;
  addOns: ApplicationCatalogEntry[];
  dependencyReport: ApplicationDependencyReport;
  warnings: string[];
  confirmed: boolean;
}

export type ApplicationOperationKind = "install" | "update" | "uninstall";

export interface ApplicationOperationOptions {
  enableForCompany?: boolean;
  simulateFailure?: boolean;
}

export interface ApplicationOperationResult {
  status: "success" | "failure" | "cancelled";
  kind: ApplicationOperationKind;
  message: string;
  application?: ApplicationCatalogEntry;
  addedApplicationIds: string[];
  removedApplicationIds: string[];
}

export interface ApplicationCatalogProvider {
  listApplications(companyId?: string, role?: string): Promise<ApplicationCatalogEntry[]>;
  getApplication(id: string, companyId?: string, role?: string): Promise<ApplicationCatalogEntry>;
  getDependencies(id: string, companyId?: string): Promise<ApplicationDependencyReport>;
  planInstallation(id: string, companyId?: string, role?: string): Promise<ApplicationPlan>;
  install(id: string, companyId?: string, role?: string, options?: ApplicationOperationOptions): Promise<ApplicationOperationResult>;
  update(id: string, companyId?: string, role?: string, options?: ApplicationOperationOptions): Promise<ApplicationOperationResult>;
  uninstall(id: string, companyId?: string, role?: string, options?: ApplicationOperationOptions): Promise<ApplicationOperationResult>;
  reset(): Promise<void>;
}

export function isInstalledState(state: ApplicationLifecycleState): boolean {
  return ["installed", "update-available", "updating", "update-failed", "uninstalling", "uninstallation-failed"].includes(state);
}

export function isBusyState(state: ApplicationLifecycleState): boolean {
  return state === "installing" || state === "updating" || state === "uninstalling";
}

export function canManageApplication(
  application: Pick<ApplicationCatalogEntry, "permissionRequirements">,
  role?: string,
  kind: ApplicationOperationKind = "install",
): boolean {
  const key = kind === "install" ? "installRoles" : kind === "update" ? "updateRoles" : "uninstallRoles";
  return Boolean(role && application.permissionRequirements[key].includes(role));
}

export function canConfigureApplication(
  application: Pick<ApplicationCatalogEntry, "permissionRequirements">,
  role?: string,
): boolean {
  return Boolean(role && application.permissionRequirements.configureRoles.includes(role));
}
