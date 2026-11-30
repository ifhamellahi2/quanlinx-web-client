import type { AdministrationProvider } from "../administration/contracts";
import type { ApplicationCatalogProvider } from "../applications/contracts";
import type { SettingsCatalogProvider } from "../settings/contracts";
import type { SpecializedCatalogProvider, SpecializedWorkspaceProvider } from "../specialized/contracts";
import type {
  ActionDefinition,
  AppNotification,
  AppSettings,
  Company,
  Contact,
  DashboardData,
  DashboardPeriod,
  DynamicRecord,
  FieldDefinition,
  MenuItem,
  ModelDefinition,
  ModelPermissions,
  NavigationApplication,
  UserProfile,
  ViewDefinition,
  WorkspaceConfiguration,
} from "../types/domain";

export interface AuthDatabase {
  id: string;
  name: string;
}

export interface AuthCapabilities {
  rememberMe: boolean;
  requiresDatabaseSelection: boolean;
  databases: AuthDatabase[];
  passwordRecovery: boolean;
  invitations: boolean;
  twoFactorAuthentication: boolean;
  recoveryCodes: boolean;
}

export interface AuthSession {
  userId: string;
  companyId: string;
  databaseId: string;
  issuedAt: number;
  expiresAt: number;
}

export type RestoreSessionResult =
  | { status: "anonymous" }
  | { status: "expired" }
  | { status: "authenticated"; session: AuthSession };

export type SignInResult =
  | { status: "authenticated"; session: AuthSession }
  | { status: "two-factor-required"; challengeId: string };

export interface AuthInvitation {
  token: string;
  email: string;
  companyName: string;
}

export interface AuthenticationProvider {
  getCapabilities(): Promise<AuthCapabilities>;
  restoreSession(): Promise<RestoreSessionResult>;
  signIn(input: {
    username: string;
    password: string;
    rememberMe: boolean;
    databaseId: string;
  }): Promise<SignInResult>;
  verifyTwoFactor(challengeId: string, code: string): Promise<AuthSession>;
  verifyRecoveryCode(challengeId: string, code: string): Promise<AuthSession>;
  requestPasswordRecovery(email: string): Promise<void>;
  resetPassword(token: string, password: string): Promise<void>;
  getInvitation(token: string): Promise<AuthInvitation>;
  acceptInvitation(token: string, name: string, password: string): Promise<void>;
  activateAccount(token: string): Promise<void>;
  signOut(): Promise<void>;
}

export interface SessionProvider {
  getActiveSession(): Promise<{ userId: string; companyId: string } | null>;
  setActiveCompany(companyId: string): Promise<void>;
}

export interface UserProvider {
  getCurrentUser(): Promise<UserProfile>;
}

export interface CompanyProvider {
  listCompanies(): Promise<Company[]>;
}

export type ApplicationProvider = ApplicationCatalogProvider;

export interface NavigationProvider {
  getForCompany(companyId: string, role: string): Promise<NavigationApplication[]>;
}

export interface WorkspaceConfigurationProvider {
  listConfigurations(): Promise<WorkspaceConfiguration[]>;
}

export interface DashboardProvider {
  getDashboard(companyId: string, period: DashboardPeriod): Promise<DashboardData>;
}

export type SearchCategory = "Applications" | "Customers" | "Products" | "Documents" | "Transactions" | "Specialized" | "Administration" | "Actions" | "Settings";

export interface SearchResult {
  id: string;
  title: string;
  detail: string;
  category: SearchCategory;
  path: string;
}

export interface SearchProvider {
  search(query: string, companyId: string, role: string): Promise<SearchResult[]>;
}

export interface MenuProvider {
  listMenus(companyId?: string): Promise<MenuItem[]>;
}

export interface ModelProvider {
  listModels(): Promise<ModelDefinition[]>;
}

export interface FieldProvider {
  listFields(model: string): Promise<FieldDefinition[]>;
}

export interface RecordProvider {
  listRecords(model: string): Promise<DynamicRecord[]>;
}

export interface ContactProvider {
  listContacts(): Promise<Contact[]>;
  createContact(contact: Omit<Contact, "id" | "updatedAt">): Promise<Contact>;
  updateContact(id: string, contact: Omit<Contact, "id" | "updatedAt">): Promise<Contact>;
}

export interface ViewProvider {
  getView(model: string, type: ViewDefinition["type"]): Promise<ViewDefinition>;
}

export interface ActionProvider {
  listActions(model: string): Promise<ActionDefinition[]>;
  executeAction(actionId: string): Promise<void>;
}

export interface SettingsProvider {
  getSettings(): Promise<AppSettings>;
}

export interface PermissionProvider {
  getPermissions(model: string): Promise<ModelPermissions>;
}

export interface NotificationProvider {
  listNotifications(): Promise<AppNotification[]>;
  markRead(notificationId: string): Promise<void>;
  markAllRead(): Promise<void>;
}

export interface QuanLinxProviders {
  authentication: AuthenticationProvider;
  sessions: SessionProvider;
  users: UserProvider;
  companies: CompanyProvider;
  applications: ApplicationProvider;
  navigation: NavigationProvider;
  workspaceConfigurations: WorkspaceConfigurationProvider;
  dashboard: DashboardProvider;
  search: SearchProvider;
  menus: MenuProvider;
  models: ModelProvider;
  fields: FieldProvider;
  records: RecordProvider;
  contacts: ContactProvider;
  views: ViewProvider;
  actions: ActionProvider;
  settings: SettingsProvider;
  settingsCenter: SettingsCatalogProvider;
  administration: AdministrationProvider;
  specialized: SpecializedCatalogProvider;
  specializedWorkspace: SpecializedWorkspaceProvider;
  permissions: PermissionProvider;
  notifications: NotificationProvider;
}
