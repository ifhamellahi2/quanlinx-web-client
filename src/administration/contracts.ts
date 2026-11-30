import type { Company, UserProfile } from "../types/domain";
import type { Condition } from "../engine/contracts";

export const ADMIN_ROLES = {
  admin: "Workspace administrator",
  owner: "Business Owner",
  financeManager: "Finance Manager",
  accountant: "Accountant",
  salesManager: "Sales Manager",
  sales: "Salesperson",
  purchaseManager: "Purchase Manager",
  warehouseManager: "Warehouse Manager",
  warehouse: "Warehouse Staff",
  manufacturingManager: "Manufacturing Manager",
  productionOperator: "Production Operator",
  hrManager: "HR Manager",
  employee: "Employee",
  auditor: "Read-only Auditor",
  member: "Workspace member",
} as const;

export type AdminRoleName = (typeof ADMIN_ROLES)[keyof typeof ADMIN_ROLES];

export type AdminUserStatus = "active" | "invited" | "inactive" | "archived";
export type InvitationStatus = "pending" | "accepted" | "expired" | "cancelled";
export type AdminCompanyStatus = "active" | "archived";
export type OrganizationUnitKind = "branch" | "department" | "business_unit" | "warehouse";
export type PermissionKind = "application" | "model" | "business_action" | "report" | "administrative";
export type PermissionEffect = "allow" | "deny" | "inherit";
export type PermissionSource = "direct" | "inherited" | "default" | "unavailable" | "feature-dependent";
export type AuditResult = "success" | "failure" | "warning";

export interface AdminUser extends UserProfile {
  username: string;
  phone: string;
  jobTitle: string;
  department: string;
  employeeId?: string;
  defaultCompanyId: string;
  companyIds: string[];
  roleIds: string[];
  groupIds: string[];
  language: string;
  timezone: string;
  status: AdminUserStatus;
  lastSignInAt?: string;
  invitationStatus?: InvitationStatus;
  twoFactorEnabled: boolean;
  recoveryConfigured: boolean;
  passwordResetRequired: boolean;
  loginNotifications: boolean;
  preferences: Record<string, string | boolean>;
}

export interface AdminInvitation {
  id: string;
  token: string;
  email: string;
  fullName?: string;
  companyId: string;
  defaultCompanyId: string;
  allowedCompanyIds: string[];
  roleId: string;
  groupIds: string[];
  status: InvitationStatus;
  createdAt: string;
  expiresAt: string;
  note?: string;
}

export interface AdminCompany extends Company {
  parentCompanyId?: string;
  status: AdminCompanyStatus;
  registrationNumber: string;
  taxReference: string;
  address: string;
  contactEmail: string;
  phone: string;
  defaultCurrency: "PKR";
  language: string;
  timezone: string;
  initials: string;
  allowedUserIds: string[];
  createdAt: string;
}

export interface OrganizationUnit {
  id: string;
  companyId: string;
  kind: OrganizationUnitKind;
  name: string;
  parentId?: string;
  managerId?: string;
  userIds: string[];
  description?: string;
}

export interface AdminRole {
  id: string;
  name: string;
  description: string;
  kind: "system" | "custom";
  applicationIds: string[];
  archived: boolean;
  userIds: string[];
}

export interface AdminGroup {
  id: string;
  name: string;
  description: string;
  parentIds: string[];
  userIds: string[];
  roleIds: string[];
  companyIds: string[];
  archived: boolean;
}

export interface PermissionDefinition {
  id: string;
  label: string;
  category: string;
  kind: PermissionKind;
  applicationId?: string;
  model?: string;
  action?: string;
  requiresFeature?: string;
  description: string;
}

export interface PermissionGrant {
  subjectId: string;
  permissionId: string;
  effect: PermissionEffect;
}

export interface RecordRule {
  id: string;
  name: string;
  description: string;
  concept:
    | "own-records"
    | "assigned-records"
    | "department-records"
    | "company-records"
    | "allowed-companies"
    | "authorized-records"
    | "conditional-filter";
  model: string;
  companyScope: "current" | "allowed" | "all-authorized";
  condition?: Condition;
  demoOnly: true;
}

export interface AdminSession {
  id: string;
  userId: string;
  companyId: string;
  device: string;
  location: string;
  startedAt: string;
  expiresAt: string;
  mfa: boolean;
  current: boolean;
  revoked: boolean;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  companyId: string;
  result: AuditResult;
  summary: string;
  before?: Record<string, string | number | boolean>;
  after?: Record<string, string | number | boolean>;
  simulated: true;
}

export interface AdministrationSnapshot {
  version: 1;
  users: AdminUser[];
  invitations: AdminInvitation[];
  companies: AdminCompany[];
  units: OrganizationUnit[];
  roles: AdminRole[];
  groups: AdminGroup[];
  permissions: PermissionDefinition[];
  grants: PermissionGrant[];
  recordRules: RecordRule[];
  sessions: AdminSession[];
  audit: AuditEvent[];
}

export interface AdminUserInput {
  name: string;
  email: string;
  username: string;
  phone: string;
  jobTitle: string;
  department: string;
  employeeId?: string;
  defaultCompanyId: string;
  companyIds: string[];
  roleIds: string[];
  groupIds: string[];
  language: string;
  timezone: string;
  status: AdminUserStatus;
  twoFactorEnabled?: boolean;
  recoveryConfigured?: boolean;
  passwordResetRequired?: boolean;
  loginNotifications?: boolean;
  preferences?: Record<string, string | boolean>;
}

export interface AdminInvitationInput {
  email: string;
  defaultCompanyId: string;
  allowedCompanyIds: string[];
  roleId: string;
  groupIds?: string[];
  fullName?: string;
  note?: string;
}

export interface AdminCompanyInput {
  name: string;
  location: string;
  parentCompanyId?: string;
  registrationNumber: string;
  taxReference: string;
  address: string;
  contactEmail: string;
  phone: string;
  language: string;
  timezone: string;
  allowedUserIds?: string[];
}

export interface OrganizationUnitInput {
  companyId: string;
  kind: OrganizationUnitKind;
  name: string;
  parentId?: string;
  managerId?: string;
  userIds?: string[];
  description?: string;
}

export interface AdminRoleInput {
  name: string;
  description: string;
  applicationIds: string[];
}

export interface AdminGroupInput {
  name: string;
  description: string;
  parentIds: string[];
  userIds: string[];
  roleIds: string[];
  companyIds: string[];
}

export interface RecordRuleInput {
  name: string;
  description: string;
  concept: RecordRule["concept"];
  model: string;
  companyScope: RecordRule["companyScope"];
  condition?: Condition;
}

export interface AuditFilter {
  actorId?: string;
  action?: string;
  resourceType?: string;
  result?: AuditResult;
  companyId?: string;
  search?: string;
}

export interface EffectivePermission {
  permissionId: string;
  label: string;
  category: string;
  kind: PermissionKind;
  allowed: boolean;
  source: PermissionSource;
  inheritedFrom?: string;
  detail: string;
}

export interface AdministrationProvider {
  snapshot(): Promise<AdministrationSnapshot>;
  listUsers(companyId: string): Promise<AdminUser[]>;
  getUser(userId: string): Promise<AdminUser>;
  createUser(input: AdminUserInput): Promise<AdminUser>;
  updateUser(userId: string, patch: Partial<AdminUserInput>): Promise<AdminUser>;
  setUserStatus(userId: string, status: AdminUserStatus): Promise<AdminUser>;
  resetPassword(userId: string): Promise<AdminUser>;
  assignUserRoles(userId: string, roleIds: string[]): Promise<AdminUser>;
  assignUserGroups(userId: string, groupIds: string[]): Promise<AdminUser>;
  assignUserCompanies(userId: string, companyIds: string[]): Promise<AdminUser>;
  listInvitations(companyId: string): Promise<AdminInvitation[]>;
  createInvitation(input: AdminInvitationInput): Promise<AdminInvitation>;
  resendInvitation(invitationId: string): Promise<AdminInvitation>;
  cancelInvitation(invitationId: string): Promise<AdminInvitation>;
  getInvitation(token: string): Promise<AdminInvitation>;
  acceptInvitation(token: string, fullName: string): Promise<AdminUser>;
  activateInvitation(token: string): Promise<AdminUser>;
  listCompanies(): Promise<AdminCompany[]>;
  getCompany(companyId: string): Promise<AdminCompany>;
  createCompany(input: AdminCompanyInput): Promise<AdminCompany>;
  updateCompany(companyId: string, patch: Partial<AdminCompanyInput>): Promise<AdminCompany>;
  setCompanyStatus(companyId: string, status: AdminCompanyStatus): Promise<AdminCompany>;
  listOrganizationUnits(companyId: string): Promise<OrganizationUnit[]>;
  createOrganizationUnit(input: OrganizationUnitInput): Promise<OrganizationUnit>;
  updateOrganizationUnit(unitId: string, patch: Partial<OrganizationUnitInput>): Promise<OrganizationUnit>;
  removeOrganizationUnit(unitId: string): Promise<void>;
  listRoles(): Promise<AdminRole[]>;
  createRole(input: AdminRoleInput): Promise<AdminRole>;
  updateRole(roleId: string, patch: Partial<AdminRoleInput>): Promise<AdminRole>;
  duplicateRole(roleId: string): Promise<AdminRole>;
  setRoleArchived(roleId: string, archived: boolean): Promise<AdminRole>;
  listGroups(): Promise<AdminGroup[]>;
  createGroup(input: AdminGroupInput): Promise<AdminGroup>;
  updateGroup(groupId: string, patch: Partial<AdminGroupInput>): Promise<AdminGroup>;
  setGroupInheritance(groupId: string, parentIds: string[]): Promise<AdminGroup>;
  setGroupArchived(groupId: string, archived: boolean): Promise<AdminGroup>;
  listPermissionDefinitions(): Promise<PermissionDefinition[]>;
  getPermissionMatrix(subjectId: string): Promise<EffectivePermission[]>;
  setPermissionGrant(subjectId: string, permissionId: string, effect: PermissionEffect): Promise<void>;
  listRecordRules(): Promise<RecordRule[]>;
  createRecordRule(input: RecordRuleInput): Promise<RecordRule>;
  getEffectivePermissions(companyId: string, userId: string): Promise<EffectivePermission[]>;
  can(companyId: string, userId: string, permissionId: string): Promise<boolean>;
  listSessions(companyId: string, userId?: string): Promise<AdminSession[]>;
  revokeSession(sessionId: string): Promise<AdminSession>;
  revokeAllSessions(companyId: string, userId: string): Promise<number>;
  listAuditEvents(filters?: AuditFilter): Promise<AuditEvent[]>;
  resetDemoData(): Promise<void>;
}

export function statusLabel(status: AdminUserStatus | InvitationStatus | AdminCompanyStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function statusTone(status: AdminUserStatus | InvitationStatus | AdminCompanyStatus):
  "success" | "warning" | "neutral" | "danger" | "info" | "sky" {
  if (status === "active" || status === "accepted") return "success";
  if (status === "pending") return "warning";
  if (status === "inactive" || status === "cancelled" || status === "archived" || status === "expired") return "neutral";
  return "sky";
}
