import { evaluateFilterGroup } from "../engine/conditions";
import type {
  EngineDataProvider, EngineRecord, FieldDefinition, FieldOption, FilterGroup,
  ListQuery, ListResult, ModelDefinition, RecordIdentifier,
} from "../engine/contracts";
import { ADMIN_ROLES, type AdministrationProvider, type AdminUser } from "./contracts";

export const ADMIN_MODEL_IDS = {
  users: "admin.users",
  invitations: "admin.invitations",
  companies: "admin.companies",
  units: "admin.units",
  roles: "admin.roles",
  groups: "admin.groups",
  recordRules: "admin.record-rules",
  sessions: "admin.sessions",
  audit: "admin.audit",
} as const;

type AdminModelId = (typeof ADMIN_MODEL_IDS)[keyof typeof ADMIN_MODEL_IDS];

const statuses: FieldOption[] = [
  { value: "active", label: "Active", tone: "success" },
  { value: "invited", label: "Invited", tone: "warning" },
  { value: "inactive", label: "Inactive", tone: "neutral" },
  { value: "archived", label: "Archived", tone: "neutral" },
];
const invitationStatuses: FieldOption[] = [
  { value: "pending", label: "Pending", tone: "warning" },
  { value: "accepted", label: "Accepted", tone: "success" },
  { value: "expired", label: "Expired", tone: "neutral" },
  { value: "cancelled", label: "Cancelled", tone: "neutral" },
];
const companyStatuses: FieldOption[] = [
  { value: "active", label: "Active", tone: "success" },
  { value: "archived", label: "Archived", tone: "neutral" },
];
const unitKinds: FieldOption[] = [
  { value: "branch", label: "Branch", tone: "sky" },
  { value: "department", label: "Department", tone: "iris" },
  { value: "business_unit", label: "Business unit", tone: "sage" },
  { value: "warehouse", label: "Warehouse", tone: "amber" },
];
const auditResults: FieldOption[] = [
  { value: "success", label: "Success", tone: "success" },
  { value: "warning", label: "Warning", tone: "warning" },
  { value: "failure", label: "Failure", tone: "danger" },
];
const conceptOptions: FieldOption[] = [
  { value: "own-records", label: "Own records" },
  { value: "assigned-records", label: "Assigned records" },
  { value: "department-records", label: "Department records" },
  { value: "company-records", label: "Company records" },
  { value: "allowed-companies", label: "Allowed companies" },
  { value: "authorized-records", label: "All authorized records" },
  { value: "conditional-filter", label: "Structured filter" },
];

function field(name: string, label: string, type: FieldDefinition["type"], extra: Partial<FieldDefinition> = {}): FieldDefinition {
  return { name, label, type, ...extra };
}
function section(id: string, label: string, fields: string[], columns: 1 | 2 | 3 = 2) {
  return { id, label, groups: [{ id: `${id}-group`, fields, columns }] };
}
const fullPermissions = {
  canRead: true, canCreate: true, canEdit: true, canDelete: false,
  canExport: true, canChangeStage: false, bulkActionIds: [],
};
const readOnlyPermissions = {
  canRead: true, canCreate: false, canEdit: false, canDelete: false,
  canExport: true, canChangeStage: false, bulkActionIds: [],
};

export const ADMIN_MODELS: ModelDefinition[] = [
  {
    id: ADMIN_MODEL_IDS.users, label: "User", applicationId: "administration", recordLabelField: "name",
    description: "Customer-managed demonstration users with roles, groups and company access.",
    fields: [
      field("avatar", "Avatar", "char", { widget: "avatar", readonly: true }),
      field("name", "Full name", "char", { required: true, validation: { minLength: 2 } }),
      field("email", "Email", "email", { required: true }),
      field("username", "Username", "char", { required: true }),
      field("phone", "Phone", "phone"),
      field("jobTitle", "Job title", "char"),
      field("department", "Department", "char"),
      field("employeeId", "Employee ID", "char"),
      field("defaultCompanyId", "Default company", "many2one", { relation: { model: ADMIN_MODEL_IDS.companies, labelField: "name", cardinality: "one" }, required: true }),
      field("companyIds", "Allowed companies", "many2many", { relation: { model: ADMIN_MODEL_IDS.companies, labelField: "name", cardinality: "many" } }),
      field("roleIds", "Roles", "many2many", { relation: { model: ADMIN_MODEL_IDS.roles, labelField: "name", cardinality: "many" } }),
      field("groupIds", "Groups", "many2many", { relation: { model: ADMIN_MODEL_IDS.groups, labelField: "name", cardinality: "many" } }),
      field("language", "Language", "selection", { options: [{ value: "English", label: "English" }, { value: "Urdu", label: "اردو (Urdu)" }] }),
      field("timezone", "Time zone", "selection", { options: [{ value: "Asia/Karachi", label: "Asia/Karachi (PKT)" }, { value: "UTC", label: "UTC" }] }),
      field("status", "Status", "status", { widget: "status-indicator", options: statuses, readonly: true }),
      field("invitationStatus", "Invitation", "status", { widget: "status-indicator", options: invitationStatuses, readonly: true }),
      field("lastSignInAt", "Last sign-in", "datetime", { readonly: true }),
      field("twoFactorEnabled", "Two-factor authentication", "boolean", { help: "Demonstration status only; no real factor is enrolled." }),
      field("recoveryConfigured", "Recovery configured", "boolean"),
      field("passwordResetRequired", "Password reset required", "boolean"),
      field("loginNotifications", "Login notifications", "boolean"),
      field("preferencesCompact", "Compact dashboard preference", "boolean"),
      field("preferencesSecurity", "Security notification preference", "boolean"),
    ],
    views: [
      {
        id: "users-list", type: "list", label: "All users", default: true, pageSize: 10,
        columns: [
          { field: "avatar" }, { field: "name" }, { field: "email" },
          { field: "jobTitle" }, { field: "department" }, { field: "status" },
          { field: "invitationStatus" }, { field: "lastSignInAt" },
        ],
        allowColumnChooser: true, allowExport: true, allowBulkActions: false,
      },
      {
        id: "users-form", type: "form", label: "User details",
        sections: [
          section("identity", "Identity", ["name", "email", "username", "phone", "jobTitle", "department", "employeeId"]),
          section("access", "Company and access", ["defaultCompanyId", "companyIds", "roleIds", "groupIds"], 1),
          section("localization", "Localization", ["language", "timezone", "status", "invitationStatus", "lastSignInAt"]),
          section("security", "Security status", ["twoFactorEnabled", "recoveryConfigured", "passwordResetRequired", "loginNotifications"]),
          section("preferences", "User-specific preferences", ["preferencesCompact", "preferencesSecurity"]),
        ],
      },
    ],
    defaultSort: { field: "name", direction: "asc" },
    permissions: fullPermissions,
  },
  {
    id: ADMIN_MODEL_IDS.invitations, label: "Invitation", applicationId: "administration", recordLabelField: "email",
    description: "Browser-local invitation records used by the authentication demonstration.",
    fields: [
      field("email", "Email", "email", { required: true }),
      field("fullName", "Full name", "char"),
      field("defaultCompanyId", "Default company", "many2one", { relation: { model: ADMIN_MODEL_IDS.companies, labelField: "name", cardinality: "one" }, required: true }),
      field("allowedCompanyIds", "Allowed companies", "many2many", { relation: { model: ADMIN_MODEL_IDS.companies, labelField: "name", cardinality: "many" } }),
      field("roleId", "Initial role", "many2one", { relation: { model: ADMIN_MODEL_IDS.roles, labelField: "name", cardinality: "one" }, required: true }),
      field("groupIds", "Initial groups", "many2many", { relation: { model: ADMIN_MODEL_IDS.groups, labelField: "name", cardinality: "many" } }),
      field("status", "Invitation status", "status", { widget: "status-indicator", options: invitationStatuses, readonly: true }),
      field("token", "Invitation token", "char", { readonly: true, help: "Shown for the demo link; no email is sent." }),
      field("createdAt", "Created", "datetime", { readonly: true }),
      field("expiresAt", "Expires", "datetime", { readonly: true }),
      field("note", "Internal note", "text"),
    ],
    views: [
      {
        id: "invitations-list", type: "list", label: "All invitations", default: true, pageSize: 10,
        columns: [{ field: "email" }, { field: "fullName" }, { field: "defaultCompanyId" }, { field: "roleId" }, { field: "status" }, { field: "expiresAt" }],
        allowColumnChooser: true, allowExport: true, allowBulkActions: false,
      },
      {
        id: "invitations-form", type: "form", label: "Invitation details",
        sections: [
          section("invitee", "Invitee", ["email", "fullName", "note"], 1),
          section("scope", "Company and access", ["defaultCompanyId", "allowedCompanyIds", "roleId", "groupIds"], 1),
          section("lifecycle", "Lifecycle", ["status", "token", "createdAt", "expiresAt"]),
        ],
      },
    ],
    defaultSort: { field: "createdAt", direction: "desc" },
    permissions: { ...fullPermissions, canEdit: false },
  },
  {
    id: ADMIN_MODEL_IDS.companies, label: "Company", applicationId: "administration", recordLabelField: "name",
    description: "Simulated company profiles inside the existing demonstration ERP.",
    fields: [
      field("name", "Company name", "char", { required: true, validation: { minLength: 2 } }),
      field("initials", "Initials", "char", { readonly: true }),
      field("location", "Location", "char"),
      field("parentCompanyId", "Parent company", "many2one", { relation: { model: ADMIN_MODEL_IDS.companies, labelField: "name", cardinality: "one" } }),
      field("status", "Status", "status", { widget: "status-indicator", options: companyStatuses, readonly: true }),
      field("registrationNumber", "Registration number", "char"),
      field("taxReference", "Tax reference", "char"),
      field("address", "Address", "text"),
      field("contactEmail", "Contact email", "email"),
      field("phone", "Phone", "phone"),
      field("language", "Language", "selection", { options: [{ value: "English", label: "English" }, { value: "Urdu", label: "اردو (Urdu)" }] }),
      field("timezone", "Time zone", "selection", { options: [{ value: "Asia/Karachi", label: "Asia/Karachi (PKT)" }, { value: "UTC", label: "UTC" }] }),
      field("allowedUserIds", "Allowed users", "many2many", { relation: { model: ADMIN_MODEL_IDS.users, labelField: "name", cardinality: "many" } }),
      field("currency", "Display currency", "char", { readonly: true }),
    ],
    views: [
      {
        id: "companies-list", type: "list", label: "All companies", default: true, pageSize: 10,
        columns: [{ field: "name" }, { field: "location" }, { field: "parentCompanyId" }, { field: "status" }, { field: "registrationNumber" }, { field: "allowedUserIds" }],
        allowColumnChooser: true, allowExport: true, allowBulkActions: false,
      },
      {
        id: "companies-form", type: "form", label: "Company details",
        sections: [
          section("identity", "Company identity", ["name", "initials", "location", "parentCompanyId", "status"]),
          section("registration", "Registration and contact", ["registrationNumber", "taxReference", "address", "contactEmail", "phone"]),
          section("preferences", "Regional preferences", ["currency", "language", "timezone"]),
          section("users", "Company access", ["allowedUserIds"], 1),
        ],
      },
    ],
    defaultSort: { field: "name", direction: "asc" },
    permissions: fullPermissions,
  },
  {
    id: ADMIN_MODEL_IDS.units, label: "Organization unit", applicationId: "administration", recordLabelField: "name",
    description: "Branches, departments, business units and warehouses with hierarchy metadata.",
    fields: [
      field("name", "Name", "char", { required: true }),
      field("kind", "Kind", "selection", { options: unitKinds, required: true }),
      field("companyId", "Company", "many2one", { relation: { model: ADMIN_MODEL_IDS.companies, labelField: "name", cardinality: "one" }, required: true }),
      field("parentId", "Parent unit", "many2one", { relation: { model: ADMIN_MODEL_IDS.units, labelField: "name", cardinality: "one" } }),
      field("managerId", "Manager", "many2one", { relation: { model: ADMIN_MODEL_IDS.users, labelField: "name", cardinality: "one" } }),
      field("userIds", "Members", "many2many", { relation: { model: ADMIN_MODEL_IDS.users, labelField: "name", cardinality: "many" } }),
      field("description", "Description", "text"),
    ],
    views: [
      {
        id: "units-list", type: "list", label: "All units", default: true, pageSize: 10,
        columns: [{ field: "name" }, { field: "kind" }, { field: "companyId" }, { field: "parentId" }, { field: "managerId" }, { field: "userIds" }],
        allowColumnChooser: true, allowExport: true, allowBulkActions: false,
      },
      {
        id: "units-form", type: "form", label: "Organization unit details",
        sections: [
          section("identity", "Unit identity", ["name", "kind", "companyId", "parentId", "description"], 1),
          section("people", "People", ["managerId", "userIds"], 1),
        ],
      },
    ],
    defaultSort: { field: "name", direction: "asc" },
    permissions: fullPermissions,
  },
  {
    id: ADMIN_MODEL_IDS.roles, label: "Role", applicationId: "administration", recordLabelField: "name",
    description: "Illustrative roles; these are not Odoo groups or real authorization records.",
    fields: [
      field("name", "Role name", "char", { required: true, validation: { minLength: 2 } }),
      field("description", "Description", "text"),
      field("kind", "Kind", "selection", { options: [{ value: "system", label: "System" }, { value: "custom", label: "Custom" }], readonly: true }),
      field("applicationIds", "Application access", "selection", { widget: "multi-select", options: [
        { value: "sales", label: "Sales" }, { value: "inventory", label: "Inventory" },
        { value: "accounting", label: "Accounting" }, { value: "employees", label: "Employees" },
        { value: "manufacturing", label: "Manufacturing" }, { value: "crm", label: "CRM" },
        { value: "purchase", label: "Purchase" }, { value: "invoicing", label: "Invoicing" },
      ] }),
      field("userIds", "Assigned users", "many2many", { relation: { model: ADMIN_MODEL_IDS.users, labelField: "name", cardinality: "many" } }),
      field("archived", "Archived", "boolean", { readonly: true }),
    ],
    views: [
      {
        id: "roles-list", type: "list", label: "Roles", default: true, pageSize: 10,
        columns: [{ field: "name" }, { field: "kind" }, { field: "description" }, { field: "applicationIds" }, { field: "userIds" }, { field: "archived" }],
        allowColumnChooser: true, allowExport: true, allowBulkActions: false,
      },
      {
        id: "roles-form", type: "form", label: "Role details",
        sections: [
          section("identity", "Role definition", ["name", "description", "kind", "archived"], 1),
          section("access", "Access summary", ["applicationIds", "userIds"], 1),
        ],
      },
    ],
    defaultSort: { field: "name", direction: "asc" },
    permissions: { ...fullPermissions, canCreate: true },
  },
  {
    id: ADMIN_MODEL_IDS.groups, label: "Group", applicationId: "administration", recordLabelField: "name",
    description: "Illustrative groups with parent inheritance and member assignments.",
    fields: [
      field("name", "Group name", "char", { required: true, validation: { minLength: 2 } }),
      field("description", "Description", "text"),
      field("parentIds", "Parent groups", "many2many", { relation: { model: ADMIN_MODEL_IDS.groups, labelField: "name", cardinality: "many" } }),
      field("userIds", "Members", "many2many", { relation: { model: ADMIN_MODEL_IDS.users, labelField: "name", cardinality: "many" } }),
      field("roleIds", "Group roles", "many2many", { relation: { model: ADMIN_MODEL_IDS.roles, labelField: "name", cardinality: "many" } }),
      field("companyIds", "Company scope", "many2many", { relation: { model: ADMIN_MODEL_IDS.companies, labelField: "name", cardinality: "many" } }),
      field("archived", "Archived", "boolean", { readonly: true }),
    ],
    views: [
      {
        id: "groups-list", type: "list", label: "Groups", default: true, pageSize: 10,
        columns: [{ field: "name" }, { field: "description" }, { field: "parentIds" }, { field: "userIds" }, { field: "companyIds" }],
        allowColumnChooser: true, allowExport: true, allowBulkActions: false,
      },
      {
        id: "groups-form", type: "form", label: "Group details",
        sections: [
          section("identity", "Group definition", ["name", "description", "archived"], 1),
          section("inheritance", "Inheritance and scope", ["parentIds", "companyIds"], 1),
          section("members", "Members and roles", ["userIds", "roleIds"], 1),
        ],
      },
    ],
    defaultSort: { field: "name", direction: "asc" },
    permissions: fullPermissions,
  },
  {
    id: ADMIN_MODEL_IDS.recordRules, label: "Record rule concept", applicationId: "administration", recordLabelField: "name",
    description: "Structured record-rule concepts. Rules are illustrative only and are never executed.",
    fields: [
      field("name", "Name", "char", { required: true }),
      field("description", "Description", "text"),
      field("concept", "Concept", "selection", { options: conceptOptions, required: true }),
      field("model", "Model", "char", { required: true }),
      field("companyScope", "Company scope", "selection", { options: [
        { value: "current", label: "Current company" }, { value: "allowed", label: "Allowed companies" }, { value: "all-authorized", label: "All authorized" },
      ] }),
      field("conditionSummary", "Structured condition", "text", { readonly: true }),
      field("demoOnly", "Demonstration only", "boolean", { readonly: true }),
    ],
    views: [
      {
        id: "record-rules-list", type: "list", label: "Record rules", default: true, pageSize: 10,
        columns: [{ field: "name" }, { field: "concept" }, { field: "model" }, { field: "companyScope" }, { field: "conditionSummary" }],
        allowColumnChooser: true, allowExport: true, allowBulkActions: false,
      },
      {
        id: "record-rules-form", type: "form", label: "Record rule concept",
        sections: [
          section("definition", "Definition", ["name", "description", "concept", "model", "companyScope"], 1),
          section("condition", "Structured condition", ["conditionSummary", "demoOnly"], 1),
        ],
      },
    ],
    defaultSort: { field: "name", direction: "asc" },
    permissions: { ...fullPermissions, canEdit: false },
  },
  {
    id: ADMIN_MODEL_IDS.sessions, label: "Session", applicationId: "administration", recordLabelField: "device",
    description: "Mock sessions and sign-in history; no real session is terminated.",
    fields: [
      field("device", "Device", "char", { required: false }),
      field("userName", "User", "char"),
      field("companyId", "Company", "many2one", { relation: { model: ADMIN_MODEL_IDS.companies, labelField: "name", cardinality: "one" } }),
      field("location", "Location", "char"),
      field("startedAt", "Started", "datetime", { readonly: true }),
      field("expiresAt", "Expires", "datetime", { readonly: true }),
      field("mfa", "Two-factor verified", "boolean", { readonly: true }),
      field("current", "Current session", "boolean", { readonly: true }),
      field("revoked", "Terminated", "boolean", { readonly: true }),
    ],
    views: [
      {
        id: "sessions-list", type: "list", label: "Active sessions", default: true, pageSize: 10,
        columns: [{ field: "userName" }, { field: "device" }, { field: "companyId" }, { field: "location" }, { field: "startedAt" }, { field: "expiresAt" }, { field: "mfa" }, { field: "revoked" }],
        allowColumnChooser: true, allowExport: true, allowBulkActions: false,
      },
      {
        id: "sessions-form", type: "form", label: "Session details",
        sections: [section("session", "Session", ["userName", "device", "companyId", "location", "startedAt", "expiresAt", "mfa", "current", "revoked"], 1)],
      },
    ],
    defaultSort: { field: "startedAt", direction: "desc" },
    permissions: readOnlyPermissions,
  },
  {
    id: ADMIN_MODEL_IDS.audit, label: "Audit event", applicationId: "administration", recordLabelField: "action",
    description: "Browser-local simulated audit events generated by mock administrative operations.",
    fields: [
      field("timestamp", "Timestamp", "datetime", { readonly: true }),
      field("action", "Action", "char", { readonly: true }),
      field("actor", "Acting user", "char", { readonly: true }),
      field("resourceType", "Resource", "char", { readonly: true }),
      field("resourceId", "Resource ID", "char", { readonly: true }),
      field("companyId", "Company", "many2one", { relation: { model: ADMIN_MODEL_IDS.companies, labelField: "name", cardinality: "one" }, readonly: true }),
      field("result", "Result", "status", { widget: "status-indicator", options: auditResults, readonly: true }),
      field("summary", "Summary", "text", { readonly: true }),
      field("changeSummary", "Changed values", "text", { readonly: true }),
    ],
    views: [
      {
        id: "audit-list", type: "list", label: "Audit log", default: true, pageSize: 10,
        columns: [{ field: "timestamp" }, { field: "action" }, { field: "actor" }, { field: "resourceType" }, { field: "companyId" }, { field: "result" }, { field: "summary" }],
        allowColumnChooser: true, allowExport: true, allowBulkActions: false,
      },
      {
        id: "audit-form", type: "form", label: "Audit event",
        sections: [
          section("event", "Event", ["timestamp", "action", "actor", "resourceType", "resourceId", "companyId", "result"], 1),
          section("changes", "Change summary", ["summary", "changeSummary"], 1),
        ],
      },
    ],
    defaultSort: { field: "timestamp", direction: "desc" },
    permissions: readOnlyPermissions,
  },
];

export function adminModel(modelId: AdminModelId | string): ModelDefinition {
  const model = ADMIN_MODELS.find((item) => item.id === modelId);
  if (!model) throw new Error(`Unknown administration model '${modelId}'.`);
  return model;
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String).filter(Boolean) : value ? [String(value)] : [];
}

function scalarRecord(value: Record<string, unknown>): Record<string, string | number | boolean> {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) =>
    typeof entry === "string" || typeof entry === "number" || typeof entry === "boolean",
  )) as Record<string, string | number | boolean>;
}

function record(modelId: AdminModelId, id: string, values: Record<string, unknown>): EngineRecord {
  return { id, model: modelId, values };
}

function userRecord(user: AdminUser): EngineRecord {
  return record(ADMIN_MODEL_IDS.users, user.id, {
    avatar: user.name, name: user.name, email: user.email, username: user.username,
    phone: user.phone, jobTitle: user.jobTitle, department: user.department, employeeId: user.employeeId,
    defaultCompanyId: user.defaultCompanyId, companyIds: user.companyIds, roleIds: user.roleIds, groupIds: user.groupIds,
    language: user.language, timezone: user.timezone, status: user.status, invitationStatus: user.invitationStatus,
    lastSignInAt: user.lastSignInAt, twoFactorEnabled: user.twoFactorEnabled,
    recoveryConfigured: user.recoveryConfigured, passwordResetRequired: user.passwordResetRequired,
    loginNotifications: user.loginNotifications,
    preferencesCompact: Boolean(user.preferences["dashboard.compact"]),
    preferencesSecurity: Boolean(user.preferences["notifications.security"]),
  });
}

function comparable(value: unknown): string | number | boolean | null {
  if (value === null || value === undefined || value === "") return null;
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") {
    const item = value as Record<string, unknown>;
    return String(item.name ?? item.label ?? item.id ?? "");
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  return String(value);
}

function compare(left: unknown, right: unknown): number {
  const a = comparable(left);
  const b = comparable(right);
  if (a === null) return b === null ? 0 : -1;
  if (b === null) return 1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
}

function selectPage(records: EngineRecord[], query: ListQuery): ListResult {
  const filtered = query.filters ? records.filter((item) => evaluateFilterGroup(query.filters as FilterGroup, item.values)) : records;
  const sorted = query.sort
    ? [...filtered].sort((left, right) => compare(left.values[query.sort!.field], right.values[query.sort!.field]) * (query.sort!.direction === "asc" ? 1 : -1))
    : filtered;
  const start = (query.page - 1) * query.pageSize;
  const pageRecords = sorted.slice(start, start + query.pageSize);
  const groups = query.groupBy
    ? [...new Set(sorted.map((item) => String(comparable(item.values[query.groupBy!]) ?? "Unassigned")))].map((key) => ({
      key, label: key,
      count: sorted.filter((item) => String(comparable(item.values[query.groupBy!]) ?? "Unassigned") === key).length,
      records: pageRecords.filter((item) => String(comparable(item.values[query.groupBy!]) ?? "Unassigned") === key),
    }))
    : undefined;
  return { records: pageRecords, page: query.page, pageSize: query.pageSize, total: filtered.length, ...(groups ? { groups } : {}) };
}

export function createAdministrationEngineProvider(admin: AdministrationProvider): EngineDataProvider {
  async function allRecords(modelId: AdminModelId, companyId?: string): Promise<EngineRecord[]> {
    switch (modelId) {
      case ADMIN_MODEL_IDS.users: {
        const all = !companyId || companyId === "all"
          ? (await admin.snapshot()).users
          : await admin.listUsers(companyId);
        return all.map(userRecord);
      }
      case ADMIN_MODEL_IDS.invitations:
        return (!companyId || companyId === "all" ? (await admin.snapshot()).invitations : await admin.listInvitations(companyId)).map((item) => record(modelId, item.id, {
          email: item.email, fullName: item.fullName, defaultCompanyId: item.defaultCompanyId,
          allowedCompanyIds: item.allowedCompanyIds, roleId: item.roleId, groupIds: item.groupIds,
          status: item.status, token: item.token, createdAt: item.createdAt, expiresAt: item.expiresAt, note: item.note,
        }));
      case ADMIN_MODEL_IDS.companies:
        return (await admin.listCompanies()).map((item) => record(modelId, item.id, {
          name: item.name, initials: item.initials, location: item.location, parentCompanyId: item.parentCompanyId,
          status: item.status, registrationNumber: item.registrationNumber, taxReference: item.taxReference,
          address: item.address, contactEmail: item.contactEmail, phone: item.phone,
          currency: item.currency, language: item.language, timezone: item.timezone, allowedUserIds: item.allowedUserIds,
        }));
      case ADMIN_MODEL_IDS.units:
        return (!companyId || companyId === "all" ? (await admin.snapshot()).units : await admin.listOrganizationUnits(companyId)).map((item) => record(modelId, item.id, {
          name: item.name, kind: item.kind, companyId: item.companyId, parentId: item.parentId,
          managerId: item.managerId, userIds: item.userIds, description: item.description,
        }));
      case ADMIN_MODEL_IDS.roles:
        return (await admin.listRoles()).map((item) => record(modelId, item.id, {
          name: item.name, description: item.description, kind: item.kind, applicationIds: item.applicationIds,
          userIds: item.userIds, archived: item.archived,
        }));
      case ADMIN_MODEL_IDS.groups:
        return (await admin.listGroups()).map((item) => record(modelId, item.id, {
          name: item.name, description: item.description, parentIds: item.parentIds, userIds: item.userIds,
          roleIds: item.roleIds, companyIds: item.companyIds, archived: item.archived,
        }));
      case ADMIN_MODEL_IDS.recordRules:
        return (await admin.listRecordRules()).map((item) => record(modelId, item.id, {
          name: item.name, description: item.description, concept: item.concept, model: item.model,
          companyScope: item.companyScope, conditionSummary: item.condition ? JSON.stringify(item.condition) : "No structured condition",
          demoOnly: item.demoOnly,
        }));
      case ADMIN_MODEL_IDS.sessions: {
        const snapshot = await admin.snapshot();
        return (!companyId || companyId === "all" ? (await admin.snapshot()).sessions : await admin.listSessions(companyId)).map((item) => record(modelId, item.id, {
          device: item.device, userName: snapshot.users.find((user) => user.id === item.userId)?.name ?? item.userId,
          companyId: item.companyId, location: item.location, startedAt: item.startedAt, expiresAt: item.expiresAt,
          mfa: item.mfa, current: item.current, revoked: item.revoked,
        }));
      }
      case ADMIN_MODEL_IDS.audit: {
        const snapshot = await admin.snapshot();
        return (await admin.listAuditEvents(companyId === "all" ? undefined : { companyId })).map((item) => record(modelId, item.id, {
          timestamp: item.timestamp, action: item.action,
          actor: snapshot.users.find((user) => user.id === item.actorId)?.name ?? item.actorId,
          resourceType: item.resourceType, resourceId: item.resourceId, companyId: item.companyId,
          result: item.result, summary: item.summary,
          changeSummary: [...Object.entries(item.before ?? {}).map(([key, value]) => `${key}: ${String(value)} →`),
            ...Object.entries(item.after ?? {}).map(([key, value]) => `${key}: → ${String(value)}`)].join(" · ") || "No field-level change recorded",
        }));
      }
      default:
        throw new Error(`Unknown administration model '${modelId}'.`);
    }
  }

  async function optionsFor(model: string) {
    const snapshot = await admin.snapshot();
    if (model === ADMIN_MODEL_IDS.companies) return snapshot.companies.map((item) => ({ id: item.id, label: item.name }));
    if (model === ADMIN_MODEL_IDS.users) return snapshot.users.map((item) => ({ id: item.id, label: item.name }));
    if (model === ADMIN_MODEL_IDS.roles) return snapshot.roles.map((item) => ({ id: item.id, label: item.name }));
    if (model === ADMIN_MODEL_IDS.groups) return snapshot.groups.map((item) => ({ id: item.id, label: item.name }));
    return [];
  }

  return {
    async listApplications() {
      return [{
        id: "administration", label: "Administration", installed: true, enabled: true,
        modelIds: ADMIN_MODELS.map((model) => model.id),
      }];
    },
    async listModels(applicationId) {
      return !applicationId || applicationId === "administration" ? ADMIN_MODELS : [];
    },
    async getModel(modelId) { return adminModel(modelId); },
    async list(modelId, query) {
      if (!ADMIN_MODELS.some((item) => item.id === modelId)) throw new Error(`Unknown administration model '${modelId}'.`);
      return selectPage(await allRecords(modelId as AdminModelId, query.companyId), query);
    },
    async get(modelId, recordId, companyId) {
      const found = (await allRecords(modelId as AdminModelId, companyId)).find((item) => String(item.id) === String(recordId));
      if (!found) throw new Error(`The requested administration record was not found.`);
      return found;
    },
    async create(modelId, values, companyId) {
      let created: EngineRecord | undefined;
      switch (modelId) {
        case ADMIN_MODEL_IDS.users:
          created = userRecord(await admin.createUser({
            name: String(values.name ?? ""), email: String(values.email ?? ""), username: String(values.username ?? String(values.email ?? "")),
            phone: String(values.phone ?? ""), jobTitle: String(values.jobTitle ?? ""), department: String(values.department ?? ""),
            employeeId: values.employeeId ? String(values.employeeId) : undefined,
            defaultCompanyId: String(values.defaultCompanyId ?? companyId ?? "company-1"),
            companyIds: strings(values.companyIds), roleIds: strings(values.roleIds), groupIds: strings(values.groupIds),
            language: String(values.language ?? "English"), timezone: String(values.timezone ?? "Asia/Karachi"),
            status: "active", twoFactorEnabled: Boolean(values.twoFactorEnabled),
            recoveryConfigured: Boolean(values.recoveryConfigured), passwordResetRequired: Boolean(values.passwordResetRequired),
            loginNotifications: Boolean(values.loginNotifications),
            preferences: {
              "dashboard.compact": Boolean(values.preferencesCompact),
              "notifications.security": Boolean(values.preferencesSecurity),
            },
          }));
          break;
        case ADMIN_MODEL_IDS.invitations:
          created = record(modelId, (await admin.createInvitation({
            email: String(values.email ?? ""), fullName: values.fullName ? String(values.fullName) : undefined,
            defaultCompanyId: String(values.defaultCompanyId ?? companyId ?? "company-1"),
            allowedCompanyIds: strings(values.allowedCompanyIds), roleId: String(values.roleId ?? ""),
            groupIds: strings(values.groupIds), note: values.note ? String(values.note) : undefined,
          })).id, values);
          break;
        case ADMIN_MODEL_IDS.companies:
          created = record(modelId, (await admin.createCompany({
            name: String(values.name ?? ""), location: String(values.location ?? ""),
            parentCompanyId: values.parentCompanyId ? String(values.parentCompanyId) : undefined,
            registrationNumber: String(values.registrationNumber ?? ""), taxReference: String(values.taxReference ?? ""),
            address: String(values.address ?? ""), contactEmail: String(values.contactEmail ?? ""), phone: String(values.phone ?? ""),
            language: String(values.language ?? "English"), timezone: String(values.timezone ?? "Asia/Karachi"),
            allowedUserIds: strings(values.allowedUserIds),
          })).id, values);
          break;
        case ADMIN_MODEL_IDS.units:
          created = record(modelId, (await admin.createOrganizationUnit({
            companyId: String(values.companyId ?? companyId ?? "company-1"), kind: values.kind as never,
            name: String(values.name ?? ""), parentId: values.parentId ? String(values.parentId) : undefined,
            managerId: values.managerId ? String(values.managerId) : undefined, userIds: strings(values.userIds),
            description: values.description ? String(values.description) : undefined,
          })).id, values);
          break;
        case ADMIN_MODEL_IDS.roles:
          created = record(modelId, (await admin.createRole({
            name: String(values.name ?? ""), description: String(values.description ?? ""), applicationIds: strings(values.applicationIds),
          })).id, values);
          break;
        case ADMIN_MODEL_IDS.groups:
          created = record(modelId, (await admin.createGroup({
            name: String(values.name ?? ""), description: String(values.description ?? ""), parentIds: strings(values.parentIds),
            userIds: strings(values.userIds), roleIds: strings(values.roleIds), companyIds: strings(values.companyIds),
          })).id, values);
          break;
        case ADMIN_MODEL_IDS.recordRules:
          created = record(modelId, (await admin.createRecordRule({
            name: String(values.name ?? ""), description: String(values.description ?? ""),
            concept: values.concept as never, model: String(values.model ?? ""), companyScope: values.companyScope as never,
          })).id, values);
          break;
        default:
          return { errors: [{ code: "read-only", message: "This administration view is read-only." }] };
      }
      return { record: created };
    },
    async update(modelId, recordId, values) {
      let updated: EngineRecord | undefined;
      switch (modelId) {
        case ADMIN_MODEL_IDS.users: {
          const user = await admin.getUser(String(recordId));
          updated = userRecord(await admin.updateUser(user.id, {
            name: String(values.name ?? user.name), email: String(values.email ?? user.email),
            username: String(values.username ?? user.username), phone: String(values.phone ?? user.phone),
            jobTitle: String(values.jobTitle ?? user.jobTitle), department: String(values.department ?? user.department),
            employeeId: values.employeeId ? String(values.employeeId) : undefined,
            defaultCompanyId: String(values.defaultCompanyId ?? user.defaultCompanyId),
            companyIds: strings(values.companyIds), roleIds: strings(values.roleIds), groupIds: strings(values.groupIds),
            language: String(values.language ?? user.language), timezone: String(values.timezone ?? user.timezone),
            twoFactorEnabled: Boolean(values.twoFactorEnabled), recoveryConfigured: Boolean(values.recoveryConfigured),
            passwordResetRequired: Boolean(values.passwordResetRequired), loginNotifications: Boolean(values.loginNotifications),
            preferences: {
              ...user.preferences,
              "dashboard.compact": Boolean(values.preferencesCompact),
              "notifications.security": Boolean(values.preferencesSecurity),
            },
          }));
          break;
        }
        case ADMIN_MODEL_IDS.companies:
          updated = record(modelId, String(recordId), {
            ...values,
            ...(await admin.updateCompany(String(recordId), {
              name: String(values.name ?? ""), location: String(values.location ?? ""),
              parentCompanyId: values.parentCompanyId ? String(values.parentCompanyId) : undefined,
              registrationNumber: String(values.registrationNumber ?? ""), taxReference: String(values.taxReference ?? ""),
              address: String(values.address ?? ""), contactEmail: String(values.contactEmail ?? ""), phone: String(values.phone ?? ""),
              language: String(values.language ?? "English"), timezone: String(values.timezone ?? "Asia/Karachi"),
            })),
          });
          break;
        case ADMIN_MODEL_IDS.units:
          updated = record(modelId, String(recordId), {
            ...values, ...(await admin.updateOrganizationUnit(String(recordId), {
              name: String(values.name ?? ""), kind: values.kind as never,
              parentId: values.parentId ? String(values.parentId) : undefined,
              managerId: values.managerId ? String(values.managerId) : undefined,
              userIds: strings(values.userIds), description: values.description ? String(values.description) : undefined,
            })),
          });
          break;
        case ADMIN_MODEL_IDS.roles:
          updated = record(modelId, String(recordId), {
            ...values, ...(await admin.updateRole(String(recordId), {
              name: String(values.name ?? ""), description: String(values.description ?? ""), applicationIds: strings(values.applicationIds),
            })),
          });
          break;
        case ADMIN_MODEL_IDS.groups:
          updated = record(modelId, String(recordId), {
            ...values, ...(await admin.updateGroup(String(recordId), {
              name: String(values.name ?? ""), description: String(values.description ?? ""), parentIds: strings(values.parentIds),
              userIds: strings(values.userIds), roleIds: strings(values.roleIds), companyIds: strings(values.companyIds),
            })),
          });
          break;
        default:
          return { errors: [{ code: "read-only", message: "This administration view is read-only." }] };
      }
      return { record: updated };
    },
    async duplicate(modelId, recordId) {
      if (modelId !== ADMIN_MODEL_IDS.roles) return { errors: [{ code: "unsupported", message: "Duplicate is available on roles only." }] };
      const duplicated = await admin.duplicateRole(String(recordId));
      return { record: await this.get(modelId, duplicated.id) };
    },
    async transition() {
      return { errors: [{ code: "unsupported", message: "Workflow stages are not used in Administration Center." }] };
    },
    async relationOptions(model) { return optionsFor(model); },
  };
}

export const ADMIN_STATUS_FILTERS: Record<string, { field: string; value: string } | undefined> = {
  all: undefined,
  active: { field: "status", value: "active" },
  invited: { field: "status", value: "invited" },
  inactive: { field: "status", value: "inactive" },
  archived: { field: "status", value: "archived" },
  pending: { field: "status", value: "pending" },
  accepted: { field: "status", value: "accepted" },
  expired: { field: "status", value: "expired" },
  cancelled: { field: "status", value: "cancelled" },
  success: { field: "result", value: "success" },
  warning: { field: "result", value: "warning" },
  failure: { field: "result", value: "failure" },
};

export function adminFilter(field: string, value: string): FilterGroup {
  return { operator: "and", rules: [{ id: `${field}-${value}`, field, operator: "eq", value }] };
}

export function isAdminArchived(record: EngineRecord): boolean {
  return Boolean(record.values.archived) || record.values.status === "archived" || record.values.revoked === true;
}

export function adminRecordSummary(record: EngineRecord): string {
  return String(record.values.name ?? record.values.email ?? record.values.device ?? record.values.action ?? record.id);
}

export const ADMIN_ROLE_OPTIONS = Object.values(ADMIN_ROLES).map((value) => ({ value, label: value }));

export function adminUserValues(values: Record<string, unknown>): Record<string, unknown> {
  return scalarRecord(values);
}

export function adminRecordId(id: RecordIdentifier): string {
  return String(id);
}
