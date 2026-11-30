export type RecordIdentifier = string | number;

export type ViewType = "list" | "form" | "kanban" | "calendar" | "graph" | "pivot" | "activity";

export type FieldType =
  | "char"
  | "text"
  | "email"
  | "phone"
  | "integer"
  | "float"
  | "money"
  | "percentage"
  | "boolean"
  | "date"
  | "datetime"
  | "selection"
  | "many2one"
  | "many2many"
  | "one2many"
  | "attachment"
  | "status"
  | "unsupported";

export type ConditionOperator =
  | "eq"
  | "neq"
  | "in"
  | "not-in"
  | "contains"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "between"
  | "is-set";

export interface FieldCondition {
  kind: "field";
  field: string;
  operator: ConditionOperator;
  value?: unknown;
}

export interface GroupCondition {
  kind: "group";
  operator: "and" | "or";
  conditions: Condition[];
}

/** Structured condition on role / company / feature context — never executable code. */
export interface ContextCondition {
  kind: "context";
  key: string;
  operator: ConditionOperator;
  value?: unknown;
}

export type Condition = FieldCondition | GroupCondition | ContextCondition;

export const contextConditionKeys = ["role", "companyId", "feature", "locale", "language"] as const;

export interface FieldValidation {
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  message?: string;
}

/** Static, serialisable widget options. No functions or expressions are accepted. */
export type FieldContext = Record<string, string | number | boolean | null | string[]>;

export interface FieldOption {
  value: string;
  label: string;
  tone?: "neutral" | "success" | "warning" | "danger" | "information" | "iris" | "sky" | "sage" | "amber" | "rose";
}

export type DisplayFormat =
  | "plain"
  | "integer"
  | "decimal"
  | "currency"
  | "percentage"
  | "date"
  | "datetime"
  | "boolean"
  | "email"
  | "phone"
  | "relation";

export interface RelationshipDefinition {
  model: string;
  labelField: string;
  cardinality: "one" | "many";
  inverseField?: string;
}

export interface LineItemFieldDefinition {
  name: string;
  label: string;
  type: "char" | "integer" | "float" | "money" | "percentage" | "selection" | "many2one";
  relation?: RelationshipDefinition;
  options?: FieldOption[];
  readonly?: boolean;
  compute?: { operation: "multiply"; fields: [string, string] };
}

export interface LineTotals {
  lines: Array<Record<string, unknown>>;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
}

export interface FieldDefinition {
  name: string;
  label: string;
  type: FieldType;
  unsupportedType?: string;
  widget?: string;
  help?: string;
  description?: string;
  placeholder?: string;
  defaultValue?: unknown;
  validation?: FieldValidation;
  context?: FieldContext;
  currency?: string;
  timezone?: string;
  dependsOn?: string[];
  required?: boolean;
  generated?: boolean;
  requiredWhen?: Condition;
  readonly?: boolean;
  readonlyWhen?: Condition;
  visibleWhen?: Condition;
  options?: FieldOption[];
  relation?: RelationshipDefinition;
  /** Structured conditions applied when loading related records. */
  relationFilter?: FilterGroup;
  lineItemFields?: LineItemFieldDefinition[];
  format?: DisplayFormat;
  precision?: number;
  group?: string;
  advanced?: boolean;
  searchable?: boolean;
  sortable?: boolean;
  writable?: boolean;
}

export interface ColumnDefinition {
  field: string;
  label?: string;
  visible?: boolean;
  sortable?: boolean;
  align?: "start" | "center" | "end";
  format?: DisplayFormat;
  width?: number;
}

export interface SortDefinition {
  field: string;
  direction: "asc" | "desc";
}

export interface FilterRule {
  id: string;
  field: string;
  operator: ConditionOperator;
  value?: unknown;
}

export interface FilterGroup {
  operator: "and" | "or";
  rules: Array<FilterRule | FilterGroup>;
}

export interface SavedViewDefinition {
  id: string;
  name: string;
  filters?: FilterGroup;
  sort?: SortDefinition;
  groupBy?: string;
  columns?: string[];
}

export interface FormFieldGroup {
  id: string;
  label?: string;
  fields: string[];
  columns?: 1 | 2 | 3;
  advanced?: boolean;
}

export interface FormSection {
  id: string;
  label: string;
  description?: string;
  groups: FormFieldGroup[];
  condition?: Condition;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
}

export interface FormTab {
  id: string;
  label: string;
  sections: FormSection[];
}

export interface WorkflowStage {
  id: string;
  label: string;
  tone?: "neutral" | "iris" | "sky" | "sage" | "amber" | "rose";
  terminal?: boolean;
}

export interface PermissionMetadata {
  canRead: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  canChangeStage: boolean;
  bulkActionIds: string[];
}

export type BooleanPermission = keyof Pick<PermissionMetadata, "canRead" | "canCreate" | "canEdit" | "canDelete" | "canExport" | "canChangeStage">;

export interface BusinessActionDefinition {
  id: string;
  label: string;
  kind: "open" | "create" | "duplicate" | "delete" | "export" | "transition" | "custom";
  handler: string;
  icon?: string;
  condition?: Condition;
  confirmation?: string;
}

export interface ApplicationDefinition {
  id: string;
  label: string;
  description?: string;
  modelIds: string[];
  installed: boolean;
  enabled: boolean;
  icon?: string;
}

export interface ViewBase {
  id: string;
  type: ViewType;
  label: string;
  default?: boolean;
  permission?: BooleanPermission;
}

export interface ListViewDefinition extends ViewBase {
  type: "list";
  columns: ColumnDefinition[];
  pageSize?: number;
  groupBy?: string;
  allowColumnChooser?: boolean;
  allowExport?: boolean;
  allowBulkActions?: boolean;
}

export interface FormViewDefinition extends ViewBase {
  type: "form";
  sections: FormSection[];
  tabs?: FormTab[];
  allowDuplicate?: boolean;
  relatedModels?: string[];
  demoCalculations?: Array<{ sourceField: string; sumField: string; targetField: string; operation: "sum-line-values" }>;
}

export interface KanbanViewDefinition extends ViewBase {
  type: "kanban";
  groupBy: string;
  cardFields: string[];
  summaryField?: string;
  allowStageChange?: boolean;
}

export interface CalendarViewDefinition extends ViewBase {
  type: "calendar";
  titleField: string;
  startField: string;
  endField?: string;
  allDayField?: string;
  categoryField?: string;
  timezone: string;
}

export interface GraphViewDefinition extends ViewBase {
  type: "graph";
  chart: "bar" | "line" | "area" | "donut" | "dots";
  dimension: string;
  measure: string;
  aggregation: "sum" | "average" | "count" | "min" | "max";
}

export interface PivotViewDefinition extends ViewBase {
  type: "pivot";
  rowDimension: string;
  columnDimension: string;
  measures: Array<{ field: string; label: string; aggregation: "sum" | "average" | "count" }>;
}

export interface ActivityViewDefinition extends ViewBase {
  type: "activity";
  dueField: string;
  statusField: string;
  ownerField: string;
  categoryField: string;
  relatedField: string;
}

export interface UnsupportedViewDefinition {
  id: string;
  type: "unsupported";
  originalType: string;
  label: string;
  default?: boolean;
  permission?: BooleanPermission;
}

export type ViewDefinition =
  | ListViewDefinition
  | FormViewDefinition
  | KanbanViewDefinition
  | CalendarViewDefinition
  | GraphViewDefinition
  | PivotViewDefinition
  | ActivityViewDefinition
  | UnsupportedViewDefinition;

/** Optional presentation hints for rendering list records as mobile cards. */
export interface MobileListMetadata {
  titleField?: string;
  subtitleField?: string;
  referenceField?: string;
  valueField?: string;
  statusField?: string;
  dateField?: string;
  hiddenFields?: string[];
  action?: string;
}

export interface ModelDefinition {
  id: string;
  label: string;
  description?: string;
  applicationId: string;
  recordLabelField: string;
  fields: FieldDefinition[];
  views: ViewDefinition[];
  permissions: PermissionMetadata;
  rolePermissions?: Record<string, Partial<PermissionMetadata>>;
  workflow?: {
    field: string;
    stages: WorkflowStage[];
  };
  actions?: BusinessActionDefinition[];
  defaultSort?: SortDefinition;
  mobileList?: MobileListMetadata;
}

export interface EngineRecord {
  id: RecordIdentifier;
  model: string;
  values: Record<string, unknown>;
  version?: number;
}

export interface ListQuery {
  page: number;
  pageSize: number;
  companyId?: string;
  role?: string;
  sort?: SortDefinition;
  filters?: FilterGroup;
  groupBy?: string;
}

export interface RecordGroup {
  key: string;
  label: string;
  count: number;
  records: EngineRecord[];
}

export interface ListResult {
  records: EngineRecord[];
  page: number;
  pageSize: number;
  total: number;
  groups?: RecordGroup[];
}

export interface ValidationIssue {
  field?: string;
  code: string;
  message: string;
}

export interface RecordMutationResult {
  record?: EngineRecord;
  errors?: ValidationIssue[];
}

export interface EngineDataProvider {
  listApplications(companyId?: string): Promise<ApplicationDefinition[]>;
  listModels(applicationId?: string, companyId?: string, role?: string): Promise<ModelDefinition[]>;
  getModel(modelId: string, companyId?: string, role?: string): Promise<ModelDefinition>;
  list(modelId: string, query: ListQuery): Promise<ListResult>;
  get(modelId: string, recordId: RecordIdentifier, companyId?: string, role?: string): Promise<EngineRecord>;
  create(modelId: string, values: Record<string, unknown>, companyId?: string, role?: string): Promise<RecordMutationResult>;
  update(modelId: string, recordId: RecordIdentifier, values: Record<string, unknown>, companyId?: string, role?: string): Promise<RecordMutationResult>;
  duplicate(modelId: string, recordId: RecordIdentifier, companyId?: string, role?: string): Promise<RecordMutationResult>;
  transition(modelId: string, recordId: RecordIdentifier, stageId: string, companyId?: string, role?: string): Promise<RecordMutationResult>;
  relationOptions(modelId: string, fieldName: string, companyId?: string, filters?: FilterGroup): Promise<Array<{ id: RecordIdentifier; label: string }>>;
}
