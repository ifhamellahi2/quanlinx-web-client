import { z } from "zod";
import type {
  ApplicationDefinition,
  Condition,
  FieldDefinition,
  FilterGroup,
  ModelDefinition,
  SavedViewDefinition,
  ViewDefinition,
} from "./contracts";

const conditionOperators = ["eq", "neq", "in", "not-in", "contains", "gt", "gte", "lt", "lte", "between", "is-set"] as const;
const fieldTypes = [
  "char", "text", "email", "phone", "integer", "float", "money", "percentage", "boolean", "date",
  "datetime", "selection", "many2one", "many2many", "one2many", "attachment", "status", "unsupported",
] as const;
const supportedViewTypes = ["list", "form", "kanban", "calendar", "graph", "pivot", "activity"] as const;
const displayFormats = ["plain", "integer", "decimal", "currency", "percentage", "date", "datetime", "boolean", "email", "phone", "relation"] as const;

function createConditionSchema(): z.ZodType<Condition> {
  return z.lazy(() => z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("field"),
      field: z.string().min(1),
      operator: z.enum(conditionOperators),
      value: z.unknown().optional(),
    }).strict(),
    z.object({
      kind: z.literal("group"),
      operator: z.enum(["and", "or"]),
      conditions: z.array(createConditionSchema()).min(1),
    }).strict(),
    z.object({
      kind: z.literal("context"),
      key: z.enum(["role", "companyId", "feature", "locale", "language"]),
      operator: z.enum(conditionOperators),
      value: z.unknown().optional(),
    }).strict(),
  ]));
}

const conditionSchema = createConditionSchema();

const rawFieldDefinitionSchema = z.object({
  name: z.string().min(1),
  label: z.string().min(1),
  type: z.string().min(1),
  unsupportedType: z.string().optional(),
  widget: z.string().min(1).optional(),
  help: z.string().optional(),
  description: z.string().optional(),
  placeholder: z.string().optional(),
  defaultValue: z.unknown().optional(),
  validation: z.object({
    min: z.number().optional(),
    max: z.number().optional(),
    minLength: z.number().int().min(0).optional(),
    maxLength: z.number().int().min(0).optional(),
    pattern: z.string().max(200).optional(),
    message: z.string().optional(),
  }).strict().optional(),
  context: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(z.string())])).optional(),
  currency: z.string().min(2).max(8).optional(),
  timezone: z.string().min(2).max(64).optional(),
  dependsOn: z.array(z.string().min(1)).optional(),
  required: z.boolean().optional(),
  generated: z.boolean().optional(),
  requiredWhen: conditionSchema.optional(),
  readonly: z.boolean().optional(),
  readonlyWhen: conditionSchema.optional(),
  visibleWhen: conditionSchema.optional(),
  options: z.array(z.object({
    value: z.string(),
    label: z.string(),
    tone: z.enum(["neutral", "success", "warning", "danger", "information", "iris", "sky", "sage", "amber", "rose"]).optional(),
  }).strict()).optional(),
  relation: z.object({
    model: z.string().min(1),
    labelField: z.string().min(1),
    cardinality: z.enum(["one", "many"]),
    inverseField: z.string().optional(),
  }).strict().optional(),
  relationFilter: createFilterGroupSchema().optional(),
  lineItemFields: z.array(z.object({
    name: z.string().min(1),
    label: z.string().min(1),
    type: z.enum(["char", "integer", "float", "money", "percentage", "selection", "many2one"]),
    options: z.array(z.object({
      value: z.string(),
      label: z.string(),
      tone: z.enum(["neutral", "success", "warning", "danger", "information", "iris", "sky", "sage", "amber", "rose"]).optional(),
    }).strict()).optional(),
    relation: z.object({
      model: z.string().min(1),
      labelField: z.string().min(1),
      cardinality: z.enum(["one", "many"]),
      inverseField: z.string().optional(),
    }).strict().optional(),
    readonly: z.boolean().optional(),
    compute: z.object({ operation: z.literal("multiply"), fields: z.tuple([z.string().min(1), z.string().min(1)]) }).strict().optional(),
  }).strict()).optional(),
  format: z.enum(displayFormats).optional(),
  precision: z.number().int().min(0).max(8).optional(),
  group: z.string().optional(),
  advanced: z.boolean().optional(),
  searchable: z.boolean().optional(),
  sortable: z.boolean().optional(),
  writable: z.boolean().optional(),
}).strict();

export const fieldDefinitionSchema: z.ZodType<FieldDefinition> = rawFieldDefinitionSchema.transform((field) => {
  if ((fieldTypes as readonly string[]).includes(field.type)) return { ...field, type: field.type as FieldDefinition["type"] };
  return { ...field, type: "unsupported", unsupportedType: field.type };
});

const columnSchema = z.object({
  field: z.string().min(1),
  label: z.string().optional(),
  visible: z.boolean().optional(),
  sortable: z.boolean().optional(),
  align: z.enum(["start", "center", "end"]).optional(),
  format: z.enum(displayFormats).optional(),
  width: z.number().int().positive().max(1200).optional(),
}).strict();

const formGroupSchema = z.object({
  id: z.string().min(1),
  label: z.string().optional(),
  fields: z.array(z.string().min(1)),
  columns: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  advanced: z.boolean().optional(),
}).strict();

const formSectionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().optional(),
  groups: z.array(formGroupSchema),
  condition: conditionSchema.optional(),
  collapsible: z.boolean().optional(),
  defaultCollapsed: z.boolean().optional(),
}).strict();

const formTabSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  sections: z.array(formSectionSchema),
}).strict();

const viewBase = {
  id: z.string().min(1),
  label: z.string().min(1),
  default: z.boolean().optional(),
  permission: z.enum(["canRead", "canCreate", "canEdit", "canDelete", "canExport", "canChangeStage"]).optional(),
};

const supportedViewDefinitionSchema = z.discriminatedUnion("type", [
  z.object({ ...viewBase, type: z.literal("list"), columns: z.array(columnSchema).min(1), pageSize: z.number().int().positive().max(200).optional(), groupBy: z.string().optional(), allowColumnChooser: z.boolean().optional(), allowExport: z.boolean().optional(), allowBulkActions: z.boolean().optional() }).strict(),
  z.object({
    ...viewBase,
    type: z.literal("form"),
    sections: z.array(formSectionSchema),
    tabs: z.array(formTabSchema).optional(),
    allowDuplicate: z.boolean().optional(),
    relatedModels: z.array(z.string()).optional(),
    demoCalculations: z.array(z.object({
      sourceField: z.string().min(1),
      sumField: z.string().min(1),
      targetField: z.string().min(1),
      operation: z.literal("sum-line-values"),
    }).strict()).optional(),
  }).strict(),
  z.object({ ...viewBase, type: z.literal("kanban"), groupBy: z.string().min(1), cardFields: z.array(z.string()), summaryField: z.string().optional(), allowStageChange: z.boolean().optional() }).strict(),
  z.object({ ...viewBase, type: z.literal("calendar"), titleField: z.string().min(1), startField: z.string().min(1), endField: z.string().optional(), allDayField: z.string().optional(), categoryField: z.string().optional(), timezone: z.string().min(1) }).strict(),
  z.object({ ...viewBase, type: z.literal("graph"), chart: z.enum(["bar", "line", "area", "donut", "dots"]), dimension: z.string().min(1), measure: z.string().min(1), aggregation: z.enum(["sum", "average", "count", "min", "max"]) }).strict(),
  z.object({ ...viewBase, type: z.literal("pivot"), rowDimension: z.string().min(1), columnDimension: z.string().min(1), measures: z.array(z.object({ field: z.string().min(1), label: z.string().min(1), aggregation: z.enum(["sum", "average", "count"]) }).strict()).min(1) }).strict(),
  z.object({ ...viewBase, type: z.literal("activity"), dueField: z.string().min(1), statusField: z.string().min(1), ownerField: z.string().min(1), categoryField: z.string().min(1), relatedField: z.string().min(1) }).strict(),
]);

export const viewDefinitionSchema: z.ZodType<ViewDefinition> = z.preprocess((value: unknown) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.type !== "string" || (supportedViewTypes as readonly string[]).includes(candidate.type)) return value;
  if (typeof candidate.id !== "string" || typeof candidate.label !== "string") return value;
  return {
    id: candidate.id,
    label: candidate.label,
    type: "unsupported",
    originalType: candidate.type,
    ...(typeof candidate.default === "boolean" ? { default: candidate.default } : {}),
    ...(typeof candidate.permission === "string" ? { permission: candidate.permission } : {}),
  };
}, z.union([
  z.object({ ...viewBase, type: z.literal("unsupported"), originalType: z.string().min(1) }).strict(),
  supportedViewDefinitionSchema,
]));

export const applicationDefinitionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().optional(),
  modelIds: z.array(z.string().min(1)),
  installed: z.boolean(),
  enabled: z.boolean(),
  icon: z.string().optional(),
}).strict();

const filterRuleSchema = z.object({
  id: z.string().min(1),
  field: z.string().min(1),
  operator: z.enum(conditionOperators),
  value: z.unknown().optional(),
}).strict();

function createFilterGroupSchema(): z.ZodType<FilterGroup> {
  return z.lazy(() => z.object({
    operator: z.enum(["and", "or"]),
    rules: z.array(z.union([filterRuleSchema, createFilterGroupSchema()])),
  }).strict());
}

export const savedViewDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  filters: createFilterGroupSchema().optional(),
  sort: z.object({ field: z.string().min(1), direction: z.enum(["asc", "desc"]) }).strict().optional(),
  groupBy: z.string().optional(),
  columns: z.array(z.string()).optional(),
}).strict();

export function parseSavedViewDefinition(value: unknown): SavedViewDefinition {
  return savedViewDefinitionSchema.parse(value);
}

const mobileListSchema = z.object({
  titleField: z.string().min(1).optional(),
  subtitleField: z.string().min(1).optional(),
  referenceField: z.string().min(1).optional(),
  valueField: z.string().min(1).optional(),
  statusField: z.string().min(1).optional(),
  dateField: z.string().min(1).optional(),
  hiddenFields: z.array(z.string().min(1)).optional(),
  action: z.string().min(1).optional(),
}).strict().optional();

export const modelDefinitionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().optional(),
  applicationId: z.string().min(1),
  recordLabelField: z.string().min(1),
  fields: z.array(fieldDefinitionSchema).min(1),
  views: z.array(viewDefinitionSchema).min(1),
  permissions: z.object({
    canRead: z.boolean(),
    canCreate: z.boolean(),
    canEdit: z.boolean(),
    canDelete: z.boolean(),
    canExport: z.boolean(),
    canChangeStage: z.boolean(),
    bulkActionIds: z.array(z.string()),
  }).strict(),
  rolePermissions: z.record(z.string(), z.object({
    canRead: z.boolean().optional(),
    canCreate: z.boolean().optional(),
    canEdit: z.boolean().optional(),
    canDelete: z.boolean().optional(),
    canExport: z.boolean().optional(),
    canChangeStage: z.boolean().optional(),
    bulkActionIds: z.array(z.string()).optional(),
  }).strict()).optional(),
  workflow: z.object({
    field: z.string().min(1),
    stages: z.array(z.object({
      id: z.string().min(1),
      label: z.string().min(1),
      tone: z.enum(["neutral", "iris", "sky", "sage", "amber", "rose"]).optional(),
      terminal: z.boolean().optional(),
    }).strict()),
  }).strict().optional(),
  actions: z.array(z.object({
    id: z.string().min(1),
    label: z.string().min(1),
    kind: z.enum(["open", "create", "duplicate", "delete", "export", "transition", "custom"]),
    handler: z.string().min(1),
    icon: z.string().optional(),
    condition: conditionSchema.optional(),
    confirmation: z.string().optional(),
  }).strict()).optional(),
  defaultSort: z.object({ field: z.string().min(1), direction: z.enum(["asc", "desc"]) }).strict().optional(),
  mobileList: mobileListSchema,
}).strict();

export function parseApplicationDefinition(value: unknown): ApplicationDefinition {
  return applicationDefinitionSchema.parse(value);
}

export function parseFieldDefinition(value: unknown): FieldDefinition {
  return fieldDefinitionSchema.parse(value);
}

export function parseViewDefinition(value: unknown): ViewDefinition {
  return viewDefinitionSchema.parse(value);
}

function collectConditionFields(condition: Condition | undefined, fieldNames: Set<string>, issues: string[], source: string) {
  if (!condition) return;
  if (condition.kind === "group") {
    for (const nested of condition.conditions) collectConditionFields(nested, fieldNames, issues, source);
  } else if (condition.kind === "field" && !fieldNames.has(condition.field)) {
    issues.push(`${source} references unknown field '${condition.field}'.`);
  }
}

export function parseModelDefinition(value: unknown): ModelDefinition {
  const parsed = modelDefinitionSchema.parse(value);
  const fieldNames = new Set(parsed.fields.map((field) => field.name));
  const issues: string[] = [];

  if (!fieldNames.has(parsed.recordLabelField)) {
    issues.push(`Unknown record label field: ${parsed.recordLabelField}`);
  }
  for (const view of parsed.views) {
    const referencedFields = view.type === "list"
      ? view.columns.map((column) => column.field)
      : view.type === "form"
        ? [
          ...view.sections.flatMap((section) => section.groups.flatMap((group) => group.fields)),
          ...(view.tabs ?? []).flatMap((tab) => tab.sections.flatMap((section) => section.groups.flatMap((group) => group.fields))),
          ...(view.demoCalculations ?? []).flatMap((calculation) => [calculation.sourceField, calculation.targetField]),
        ]
        : view.type === "kanban"
          ? [view.groupBy, ...view.cardFields, ...(view.summaryField ? [view.summaryField] : [])]
          : view.type === "calendar"
            ? [view.titleField, view.startField, view.endField, view.allDayField, view.categoryField].filter((field): field is string => Boolean(field))
            : view.type === "graph"
              ? [view.dimension, view.measure]
              : view.type === "pivot"
                ? [view.rowDimension, view.columnDimension, ...view.measures.map((measure) => measure.field)]
                        : view.type === "activity"
                          ? [view.dueField, view.statusField, view.ownerField, view.categoryField, view.relatedField]
                          : [];
    for (const name of referencedFields) {
      if (!fieldNames.has(name)) issues.push(`View '${view.id}' references unknown field '${name}'.`);
    }
    for (const field of parsed.fields) {
      const lineFieldNames = new Set((field.lineItemFields ?? []).map((lineField) => lineField.name));
      for (const lineField of field.lineItemFields ?? []) {
        if (lineField.compute) {
          for (const name of lineField.compute.fields) {
            if (!lineFieldNames.has(name)) issues.push(`Line field '${lineField.name}' references unknown line item field '${name}'.`);
          }
        }
      }
    }
    if (view.type === "form") {
      for (const calculation of view.demoCalculations ?? []) {
        const lineFields = parsed.fields.find((field) => field.name === calculation.sourceField)?.lineItemFields ?? [];
        if (!lineFields.some((lineField) => lineField.name === calculation.sumField)) {
          issues.push(`View '${view.id}' sums unknown line field '${calculation.sumField}'.`);
        }
      }
      for (const tab of view.tabs ?? []) {
        for (const section of tab.sections) collectConditionFields(section.condition, fieldNames, issues, `Section '${section.id}'`);
      }
    }
    for (const section of view.type === "form" ? view.sections : []) {
      collectConditionFields(section.condition, fieldNames, issues, `Section '${section.id}'`);
    }
  }

  for (const field of parsed.fields) {
    collectConditionFields(field.visibleWhen, fieldNames, issues, `Field '${field.name}' visibility`);
    collectConditionFields(field.requiredWhen, fieldNames, issues, `Field '${field.name}' requirement`);
    collectConditionFields(field.readonlyWhen, fieldNames, issues, `Field '${field.name}' read-only rule`);
  }
  for (const action of parsed.actions ?? []) collectConditionFields(action.condition, fieldNames, issues, `Action '${action.id}'`);
  if (parsed.defaultSort && !fieldNames.has(parsed.defaultSort.field)) issues.push(`Unknown default sort field: ${parsed.defaultSort.field}`);
  if (parsed.workflow && !fieldNames.has(parsed.workflow.field)) issues.push(`Unknown workflow field: ${parsed.workflow.field}`);
  if (parsed.mobileList) {
    const mobile = parsed.mobileList;
    const referenced = [
      mobile.titleField, mobile.subtitleField, mobile.referenceField,
      mobile.valueField, mobile.statusField, mobile.dateField, ...(mobile.hiddenFields ?? []),
    ].filter((field): field is string => Boolean(field));
    for (const name of referenced) {
      if (!fieldNames.has(name)) issues.push(`Mobile list metadata references unknown field '${name}'.`);
    }
  }

  if (issues.length) {
    throw new z.ZodError(issues.map((message) => ({
      code: "custom",
      path: ["views"],
      message,
    })));
  }
  return parsed;
}
