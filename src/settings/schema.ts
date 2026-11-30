import { z } from "zod";
import { SETTING_SCOPES, SETTING_TYPES, type SettingsCategory } from "./contracts";

const conditionValueSchema = z.union([
  z.string(), z.number(), z.boolean(), z.null(),
  z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])),
]);

function conditionSchema(): z.ZodType<import("../engine/contracts").Condition> {
  return z.lazy(() => z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("field"), field: z.string().min(1), operator: z.enum(["eq", "neq", "in", "not-in", "contains", "gt", "gte", "lt", "lte", "between", "is-set"]), value: conditionValueSchema.optional() }).strict(),
    z.object({ kind: z.literal("group"), operator: z.enum(["and", "or"]), conditions: z.array(conditionSchema()).min(1) }).strict(),
    z.object({ kind: z.literal("context"), key: z.enum(["role", "companyId", "feature", "locale", "language"]), operator: z.enum(["eq", "neq", "in", "not-in", "contains", "gt", "gte", "lt", "lte", "between", "is-set"]), value: conditionValueSchema.optional() }).strict(),
  ]));
}

const settingValueSchema = z.union([z.string(), z.number(), z.boolean(), z.array(z.string()), z.null()]);

const dependencySchema = z.object({ id: z.string().min(1), label: z.string().min(1) }).strict();

const fieldSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().min(1),
  type: z.enum(SETTING_TYPES),
  scope: z.enum(SETTING_SCOPES),
  defaultValue: settingValueSchema,
  options: z.array(z.object({ value: z.string(), label: z.string().min(1) }).strict()).optional(),
  relation: z.string().min(1).optional(),
  placeholder: z.string().optional(),
  validation: z.object({
    min: z.number().optional(), max: z.number().optional(),
    minLength: z.number().int().min(0).optional(), maxLength: z.number().int().min(0).optional(),
    pattern: z.string().max(200).optional(), message: z.string().optional(),
  }).strict().optional(),
  required: z.boolean().optional(),
  readOnly: z.boolean().optional(),
  help: z.string().optional(),
  warning: z.string().optional(),
  visibleWhen: conditionSchema().optional(),
  editableWhen: conditionSchema().optional(),
  requiredWhen: conditionSchema().optional(),
  requiresFeatures: z.array(dependencySchema).optional(),
  requiresApps: z.array(dependencySchema).optional(),
  conflictsWith: z.array(dependencySchema).optional(),
  dependentRecords: z.string().optional(),
  advanced: z.boolean().optional(),
  resettable: z.boolean().optional(),
  saveBehavior: z.enum(["draft", "immediate"]).optional(),
  unsupportedType: z.string().optional(),
}).strict().superRefine((field, context) => {
  const addIssue = (message: string) => context.addIssue({ code: z.ZodIssueCode.custom, message });
  if (["boolean"].includes(field.type) && typeof field.defaultValue !== "boolean") addIssue(`${field.id} must default to a boolean.`);
  if (["number", "money", "percent"].includes(field.type) && typeof field.defaultValue !== "number") addIssue(`${field.id} must default to a number.`);
  if (field.type === "multiselect" && !Array.isArray(field.defaultValue)) addIssue(`${field.id} must default to an array.`);
  if (["select", "radio", "relation", "multiselect"].includes(field.type) && !field.options?.length) addIssue(`${field.id} requires options.`);
  if (field.relation && field.type !== "relation") addIssue(`${field.id} declares a relation on the wrong type.`);
});

const groupSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().optional(),
  advanced: z.boolean().optional(),
  fields: z.array(fieldSchema).min(1),
  actions: z.array(z.object({ id: z.string().min(1), label: z.string().min(1), path: z.string().startsWith("/") }).strict()).optional(),
}).strict();

const sectionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().optional(),
  applicationId: z.string().min(1).optional(),
  requiredRoles: z.array(z.string().min(1)).optional(),
  requiresApps: z.array(z.string().min(1)).optional(),
  groups: z.array(groupSchema).min(1),
}).strict();

const categorySchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().min(1),
  icon: z.string().min(1).optional(),
  scope: z.enum(SETTING_SCOPES).optional(),
  applicationId: z.string().min(1).optional(),
  requiredRoles: z.array(z.string().min(1)).optional(),
  sections: z.array(sectionSchema),
}).strict();

export function parseSettingsCatalog(value: unknown): SettingsCategory[] {
  const result = z.array(categorySchema).safeParse(value);
  if (!result.success) {
    throw new Error(`Invalid settings metadata: ${result.error.issues.map((issue) => issue.message || issue.path.join(".")).join("; ")}`);
  }
  const ids = new Set<string>();
  for (const category of result.data) {
    for (const section of category.sections) {
      for (const group of section.groups) {
        for (const field of group.fields) {
          if (ids.has(field.id)) throw new Error(`Invalid settings metadata: duplicate field '${field.id}'.`);
          ids.add(field.id);
        }
      }
    }
  }
  return result.data as SettingsCategory[];
}
