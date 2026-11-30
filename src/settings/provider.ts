import { getConfiguredApplicationIds } from "../applications/state";
import { APPLICATION_ROLES } from "../applications/contracts";
import type {
  SettingDefinition, SettingValue, SettingsCategory, SettingsCategoryView,
  SettingsContextInput, SettingsIssue, SettingsSaveOptions, SettingsSaveResult,
  SettingsCatalogProvider,
} from "./contracts";
import { defaultSettingValues, settingsCategoryByFieldId, settingsFieldsById, settingsCatalog } from "./metadata";
import { collectSettingIssues } from "./dependencies";
import {
  companyKey, installationKey, readStoredSettingValues, resetStoredSettingValues,
  userKey, writeSettingValues,
} from "./state";

const { member } = APPLICATION_ROLES;

function roleFor(input: SettingsContextInput): string {
  return input.role || member;
}

function rolesAllowed(requiredRoles: string[] | undefined, role: string): boolean {
  return !requiredRoles?.length || requiredRoles.includes(role);
}

function applicationIdFor(category: SettingsCategory): string {
  return category.applicationId ?? "shared";
}

function keyFor(setting: SettingDefinition, category: SettingsCategory, input: SettingsContextInput): string {
  const applicationId = applicationIdFor(category);
  if (setting.scope === "installation") return installationKey(applicationId, setting.id);
  if (setting.scope === "company") return companyKey(input.companyId, applicationId, setting.id);
  return userKey(input.companyId, input.userId, applicationId, setting.id);
}

function sameValue(left: SettingValue, right: SettingValue): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function categoriesFor(input: SettingsContextInput): SettingsCategory[] {
  const enabledApps = new Set(getConfiguredApplicationIds(input.companyId));
  return settingsCatalog.filter((category) =>
    !category.applicationId || enabledApps.has(category.applicationId));
}

function contextFor(input: SettingsContextInput) {
  return {
    companyId: input.companyId,
    userId: input.userId,
    role: input.role,
    enabledApps: getConfiguredApplicationIds(input.companyId),
  };
}

function permissionIssues(
  fieldIds: string[],
  input: SettingsContextInput,
  enabledApps: string[],
): SettingsIssue[] {
  const role = roleFor(input);
  const issues: SettingsIssue[] = [];
  for (const fieldId of fieldIds) {
    const setting = settingsFieldsById.get(fieldId);
    const category = settingsCategoryByFieldId.get(fieldId);
    if (!setting || !category) continue;
    const section = category.sections.find((candidate) =>
      candidate.groups.some((group) => group.fields.some((field) => field.id === fieldId)));
    if (!rolesAllowed(category.requiredRoles, role) ||
        (section?.requiredRoles && !rolesAllowed(section.requiredRoles, role))) {
      issues.push({ field: fieldId, code: "permission", message: `${setting.label} requires additional permissions.` });
    } else if (category.applicationId && !enabledApps.includes(category.applicationId)) {
      issues.push({ field: fieldId, code: "unavailable", message: `${setting.label} is unavailable because ${category.label} is not installed for this company.` });
    }
  }
  return issues;
}

function createSettingsProvider(): SettingsCatalogProvider {
  return {
    async listCategories(input) {
      return categoriesFor(input);
    },

    async getCategory(categoryId, input): Promise<SettingsCategoryView | undefined> {
      const category = categoriesFor(input).find((candidate) => candidate.id === categoryId);
      if (!category) return undefined;
      const role = roleFor(input);
      if (!rolesAllowed(category.requiredRoles, role)) {
        return { ...category, sections: [], restricted: true, unavailableReason: "Your role cannot view this category." };
      }
      const enabledApps = getConfiguredApplicationIds(input.companyId);
      const sections = category.sections.filter((section) => {
        if (section.requiredRoles && !rolesAllowed(section.requiredRoles, role)) return false;
        return !section.requiresApps?.length || section.requiresApps.every((appId) => enabledApps.includes(appId));
      });
      return {
        ...category,
        sections,
        unavailableReason: sections.length === 0 ? "No settings are available for this company." : undefined,
      };
    },

    async getValues(input) {
      const values = defaultSettingValues();
      const stored = readStoredSettingValues();
      for (const [id, setting] of settingsFieldsById) {
        const category = settingsCategoryByFieldId.get(id);
        if (!category) continue;
        const key = keyFor(setting, category, input);
        if (Object.prototype.hasOwnProperty.call(stored, key)) values[id] = stored[key];
      }
      return values;
    },

    async saveValues(values, options: SettingsSaveOptions): Promise<SettingsSaveResult> {
      const context = contextFor(options);
      const fieldIds = Object.keys(values).filter((fieldId) => settingsFieldsById.has(fieldId));
      const issues = [
        ...permissionIssues(fieldIds, options, context.enabledApps),
        ...collectSettingIssues(
          fieldIds.map((fieldId) => settingsFieldsById.get(fieldId)!),
          values as Record<string, SettingValue>,
          context,
        ),
      ];
      const blocked = new Set(issues.map((issue) => issue.field));
      const savedIds = fieldIds.filter((fieldId) => !blocked.has(fieldId));

      if (options.simulateFailure) {
        return {
          status: "failure",
          message: "Simulated save failure. Your draft is still available; retry when ready.",
          issues: [...issues, { field: "*", code: "unavailable", message: "Save was deliberately interrupted." }],
          savedIds: [],
        };
      }
      if (issues.length) {
        return { status: "failure", message: "Some settings could not be saved. Review the highlighted fields.", issues, savedIds: [] };
      }

      const updates: Record<string, SettingValue> = {};
      const removals: string[] = [];
      for (const fieldId of savedIds) {
        const setting = settingsFieldsById.get(fieldId)!;
        const category = settingsCategoryByFieldId.get(fieldId)!;
        const key = keyFor(setting, category, options);
        const value = values[fieldId];
        if (sameValue(value, setting.defaultValue)) removals.push(key);
        else updates[key] = value;
      }
      writeSettingValues(updates, removals);
      return { status: "success", message: `${savedIds.length} setting${savedIds.length === 1 ? "" : "s"} saved.`, issues: [], savedIds };
    },

    async resetValues(fieldIds, options: SettingsSaveOptions): Promise<SettingsSaveResult> {
      if (options.simulateFailure) {
        return { status: "failure", message: "Simulated save failure during reset.", issues: [], savedIds: [] };
      }
      const removals: string[] = [];
      for (const fieldId of fieldIds) {
        const setting = settingsFieldsById.get(fieldId);
        const category = settingsCategoryByFieldId.get(fieldId);
        if (!setting || !category) continue;
        removals.push(keyFor(setting, category, options));
      }
      writeSettingValues({}, removals);
      return { status: "success", message: `${removals.length} setting${removals.length === 1 ? "" : "s"} reset to defaults.`, issues: [], savedIds: fieldIds };
    },
  };
}

export const settingsProvider = createSettingsProvider();

export function resetSettingsState() {
  resetStoredSettingValues();
}
