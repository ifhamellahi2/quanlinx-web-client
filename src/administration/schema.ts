import { z } from "zod";
import type { AdministrationSnapshot } from "./contracts";

const text = z.string();
const nonEmpty = z.string().min(1);
const stringList = z.array(z.string());
const scalarRecord = z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]));

const conditionValue = z.union([
  z.string(), z.number(), z.boolean(), z.null(),
  z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])),
]);

function conditionSchema(): z.ZodType<import("../engine/contracts").Condition> {
  return z.lazy(() => z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("field"), field: nonEmpty, operator: z.enum(["eq", "neq", "in", "not-in", "contains", "gt", "gte", "lt", "lte", "between", "is-set"]), value: conditionValue.optional() }).strict(),
    z.object({ kind: z.literal("group"), operator: z.enum(["and", "or"]), conditions: z.array(conditionSchema()).min(1) }).strict(),
    z.object({ kind: z.literal("context"), key: z.enum(["role", "companyId", "feature", "locale", "language"]), operator: z.enum(["eq", "neq", "in", "not-in", "contains", "gt", "gte", "lt", "lte", "between", "is-set"]), value: conditionValue.optional() }).strict(),
  ]));
}

const userSchema = z.object({
  id: nonEmpty, name: nonEmpty, email: z.email(), role: nonEmpty, username: nonEmpty,
  phone: text, jobTitle: text, department: text, employeeId: text.optional(),
  defaultCompanyId: nonEmpty, companyIds: stringList, roleIds: stringList, groupIds: stringList,
  language: nonEmpty, timezone: nonEmpty,
  status: z.enum(["active", "invited", "inactive", "archived"]),
  lastSignInAt: text.optional(), invitationStatus: z.enum(["pending", "accepted", "expired", "cancelled"]).optional(),
  twoFactorEnabled: z.boolean(), recoveryConfigured: z.boolean(),
  passwordResetRequired: z.boolean(), loginNotifications: z.boolean(),
  preferences: z.record(z.string(), z.union([z.string(), z.boolean()])),
}).strict();

const invitationSchema = z.object({
  id: nonEmpty, token: nonEmpty, email: z.email(), fullName: text.optional(),
  companyId: nonEmpty, defaultCompanyId: nonEmpty, allowedCompanyIds: stringList,
  roleId: nonEmpty, groupIds: stringList,
  status: z.enum(["pending", "accepted", "expired", "cancelled"]),
  createdAt: text, expiresAt: text, note: text.optional(),
}).strict();

const companySchema = z.object({
  id: nonEmpty, name: nonEmpty, location: text, currency: z.literal("PKR"),
  parentCompanyId: text.optional(), status: z.enum(["active", "archived"]),
  registrationNumber: text, taxReference: text, address: text, contactEmail: text,
  phone: text, defaultCurrency: z.literal("PKR"), language: nonEmpty, timezone: nonEmpty,
  initials: nonEmpty, allowedUserIds: stringList, createdAt: text,
}).strict();

const unitSchema = z.object({
  id: nonEmpty, companyId: nonEmpty,
  kind: z.enum(["branch", "department", "business_unit", "warehouse"]),
  name: nonEmpty, parentId: text.optional(), managerId: text.optional(),
  userIds: stringList, description: text.optional(),
}).strict();

const roleSchema = z.object({
  id: nonEmpty, name: nonEmpty, description: text,
  kind: z.enum(["system", "custom"]), applicationIds: stringList,
  archived: z.boolean(), userIds: stringList,
}).strict();

const groupSchema = z.object({
  id: nonEmpty, name: nonEmpty, description: text, parentIds: stringList,
  userIds: stringList, roleIds: stringList, companyIds: stringList, archived: z.boolean(),
}).strict();

const permissionSchema = z.object({
  id: nonEmpty, label: nonEmpty, category: nonEmpty,
  kind: z.enum(["application", "model", "business_action", "report", "administrative"]),
  applicationId: text.optional(), model: text.optional(), action: text.optional(),
  requiresFeature: text.optional(), description: text,
}).strict();

const grantSchema = z.object({
  subjectId: nonEmpty, permissionId: nonEmpty, effect: z.enum(["allow", "deny", "inherit"]),
}).strict();

const ruleSchema = z.object({
  id: nonEmpty, name: nonEmpty, description: text,
  concept: z.enum(["own-records", "assigned-records", "department-records", "company-records", "allowed-companies", "authorized-records", "conditional-filter"]),
  model: nonEmpty, companyScope: z.enum(["current", "allowed", "all-authorized"]),
  condition: conditionSchema().optional(), demoOnly: z.literal(true),
}).strict();

const sessionSchema = z.object({
  id: nonEmpty, userId: nonEmpty, companyId: nonEmpty, device: text, location: text,
  startedAt: text, expiresAt: text, mfa: z.boolean(), current: z.boolean(), revoked: z.boolean(),
}).strict();

const auditSchema = z.object({
  id: nonEmpty, timestamp: text, actorId: nonEmpty, action: nonEmpty,
  resourceType: nonEmpty, resourceId: text, companyId: text,
  result: z.enum(["success", "failure", "warning"]), summary: nonEmpty,
  before: scalarRecord.optional(), after: scalarRecord.optional(), simulated: z.literal(true),
}).strict();

const snapshotSchema = z.object({
  version: z.literal(1),
  users: z.array(userSchema),
  invitations: z.array(invitationSchema),
  companies: z.array(companySchema),
  units: z.array(unitSchema),
  roles: z.array(roleSchema),
  groups: z.array(groupSchema),
  permissions: z.array(permissionSchema),
  grants: z.array(grantSchema),
  recordRules: z.array(ruleSchema),
  sessions: z.array(sessionSchema),
  audit: z.array(auditSchema),
}).strict();

const adminCatalogSchema = z.object({
  navigation: z.array(z.object({
    id: nonEmpty, label: nonEmpty, path: z.string().startsWith("/"), description: nonEmpty,
    requiredRoles: stringList.min(1),
  }).strict()),
  unitKinds: z.array(z.object({ id: z.enum(["branch", "department", "business_unit", "warehouse"]), label: nonEmpty, description: nonEmpty }).strict()),
  recordRuleConcepts: z.array(z.object({ id: ruleSchema.shape.concept, label: nonEmpty, description: nonEmpty }).strict()),
}).strict();

export function parseAdministrationSnapshot(value: unknown): AdministrationSnapshot {
  const result = snapshotSchema.safeParse(value);
  if (!result.success) {
    throw new Error(`Invalid administration data: ${result.error.issues.map((issue) => issue.message || issue.path.join(".")).join("; ")}`);
  }
  return result.data;
}

export function parseAdministrationCatalog(value: unknown) {
  const result = adminCatalogSchema.safeParse(value);
  if (!result.success) {
    throw new Error(`Invalid administration metadata: ${result.error.issues.map((issue) => issue.message || issue.path.join(".")).join("; ")}`);
  }
  const ids = new Set<string>();
  for (const item of result.data.navigation) {
    if (ids.has(item.id)) throw new Error(`Invalid administration metadata: duplicate navigation id '${item.id}'.`);
    ids.add(item.id);
  }
  return result.data;
}
