import type { Condition, FieldValidation } from "../engine/contracts";

export const SETTING_SCOPES = ["installation", "company", "user"] as const;
export type SettingScope = (typeof SETTING_SCOPES)[number];

export const SETTING_TYPES = [
  "boolean", "text", "longText", "number", "money", "percent", "select",
  "multiselect", "relation", "radio", "date", "time", "file", "image",
  "readonly", "unsupported",
] as const;
export type SettingType = (typeof SETTING_TYPES)[number];

export type SettingValue = string | number | boolean | string[] | null;

export interface SettingOption {
  value: string;
  label: string;
}

export interface SettingDependency {
  id: string;
  label: string;
}

export interface SettingAction {
  id: string;
  label: string;
  path: string;
}

export interface SettingDefinition {
  id: string;
  label: string;
  description: string;
  type: SettingType;
  scope: SettingScope;
  defaultValue: SettingValue;
  options?: SettingOption[];
  relation?: string;
  placeholder?: string;
  validation?: FieldValidation;
  required?: boolean;
  readOnly?: boolean;
  help?: string;
  warning?: string;
  visibleWhen?: Condition;
  editableWhen?: Condition;
  requiredWhen?: Condition;
  requiresFeatures?: SettingDependency[];
  requiresApps?: SettingDependency[];
  conflictsWith?: SettingDependency[];
  dependentRecords?: string;
  advanced?: boolean;
  resettable?: boolean;
  saveBehavior?: "draft" | "immediate";
  unsupportedType?: string;
}

export interface SettingGroup {
  id: string;
  label: string;
  description?: string;
  advanced?: boolean;
  fields: SettingDefinition[];
  actions?: SettingAction[];
}

export interface SettingSection {
  id: string;
  label: string;
  description?: string;
  applicationId?: string;
  requiredRoles?: string[];
  requiresApps?: string[];
  groups: SettingGroup[];
}

export interface SettingsCategory {
  id: string;
  label: string;
  description: string;
  icon?: string;
  scope?: SettingScope;
  applicationId?: string;
  requiredRoles?: string[];
  sections: SettingSection[];
}

export interface SettingsCategoryView extends SettingsCategory {
  restricted?: boolean;
  unavailableReason?: string;
}

export interface SettingsContextInput {
  companyId: string;
  userId: string;
  role?: string;
}

export interface SettingsSaveOptions extends SettingsContextInput {
  simulateFailure?: boolean;
}

export type SettingsIssueCode = "required" | "invalid" | "dependency" | "conflict" | "permission" | "unavailable";

export interface SettingsIssue {
  field: string;
  code: SettingsIssueCode;
  message: string;
}

export interface SettingsSaveResult {
  status: "success" | "failure";
  message: string;
  issues: SettingsIssue[];
  savedIds: string[];
}

export interface SettingsCatalogProvider {
  listCategories(input: SettingsContextInput): Promise<SettingsCategory[]>;
  getCategory(categoryId: string, input: SettingsContextInput): Promise<SettingsCategoryView | undefined>;
  getValues(input: SettingsContextInput): Promise<Record<string, SettingValue>>;
  saveValues(values: Record<string, SettingValue>, options: SettingsSaveOptions): Promise<SettingsSaveResult>;
  resetValues(fieldIds: string[], options: SettingsSaveOptions): Promise<SettingsSaveResult>;
}

export function isTruthySetting(value: SettingValue | undefined): boolean {
  return value === true || (typeof value === "string" && value.length > 0) ||
    (Array.isArray(value) && value.length > 0) || (typeof value === "number" && value !== 0);
}

export function scopeLabel(scope: SettingScope): string {
  return scope === "installation" ? "Installation-wide" : scope === "company" ? "Company" : "Personal";
}
