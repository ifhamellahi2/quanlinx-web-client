import { evaluateCondition, evaluationContext } from "../engine/conditions";
import type { SettingDefinition, SettingValue, SettingsIssue } from "./contracts";
import { isTruthySetting } from "./contracts";

export interface SettingEvaluationContext {
  companyId: string;
  userId: string;
  role?: string;
  enabledApps: string[];
}

export interface SettingEvaluation {
  visible: boolean;
  editable: boolean;
  required: boolean;
  unavailable: boolean;
  missingFeatures: string[];
  missingApps: string[];
  conflicts: string[];
  warning?: string;
}

const EMPTY_EVALUATION: SettingEvaluation = {
  visible: true, editable: true, required: false, unavailable: false,
  missingFeatures: [], missingApps: [], conflicts: [],
};

export function evaluateSetting(
  setting: SettingDefinition,
  values: Record<string, SettingValue>,
  context: SettingEvaluationContext,
): SettingEvaluation {
  const evaluationValues: Record<string, unknown> = { ...values };
  const evaluationContextValues = {
    ...evaluationContext(context.role, context.companyId),
    feature: setting.id,
  };

  if (!evaluateCondition(setting.visibleWhen, evaluationValues, evaluationContextValues)) {
    return { ...EMPTY_EVALUATION, visible: false, editable: false };
  }

  const missingFeatures = (setting.requiresFeatures ?? [])
    .filter((dependency) => !isTruthySetting(values[dependency.id]))
    .map((dependency) => dependency.label);
  const missingApps = (setting.requiresApps ?? [])
    .filter((dependency) => !context.enabledApps.includes(dependency.id))
    .map((dependency) => dependency.label);
  const conflicts = (setting.conflictsWith ?? [])
    .filter((dependency) => isTruthySetting(values[dependency.id]))
    .map((dependency) => dependency.label);

  const unavailable = missingApps.length > 0 ||
    (setting.readOnly ?? false) ||
    !evaluateCondition(setting.editableWhen, evaluationValues, evaluationContextValues);

  const warningParts = [setting.warning];
  if (missingFeatures.length) warningParts.push(`Requires: ${missingFeatures.join(", ")}.`);
  if (missingApps.length) warningParts.push(`Requires application: ${missingApps.join(", ")}.`);
  if (conflicts.length) warningParts.push(`Conflicts with: ${conflicts.join(", ")}.`);

  return {
    visible: true,
    editable: !unavailable,
    required: Boolean(setting.required) ||
      (setting.requiredWhen ? evaluateCondition(setting.requiredWhen, evaluationValues, evaluationContextValues) : false),
    unavailable,
    missingFeatures,
    missingApps,
    conflicts,
    warning: warningParts.filter(Boolean).join(" ") || undefined,
  };
}

/** Save-time validation. Values are never dropped: every issue is reported to the caller. */
export function collectSettingIssues(
  settings: SettingDefinition[],
  values: Record<string, SettingValue>,
  context: SettingEvaluationContext,
): SettingsIssue[] {
  const issues: SettingsIssue[] = [];
  for (const setting of settings) {
    const evaluation = evaluateSetting(setting, values, context);
    if (!evaluation.visible) continue;
    const value = values[setting.id];

    if (evaluation.required && !isTruthySetting(value)) {
      issues.push({ field: setting.id, code: "required", message: `${setting.label} is required.` });
      continue;
    }

    const rules = setting.validation;
    if (rules && value !== null && value !== undefined && value !== "") {
      let invalid = false;
      if (typeof value === "number") {
        invalid = (rules.min !== undefined && value < rules.min) || (rules.max !== undefined && value > rules.max);
      }
      if (typeof value === "string") {
        invalid = (rules.minLength !== undefined && value.length < rules.minLength) ||
          (rules.maxLength !== undefined && value.length > rules.maxLength) ||
          (rules.pattern ? !new RegExp(rules.pattern).test(value) : false);
      }
      if (invalid) {
        issues.push({ field: setting.id, code: "invalid", message: rules.message ?? `${setting.label} is invalid.` });
      }
    }

    if (!isTruthySetting(value)) continue;

    if (evaluation.missingFeatures.length || evaluation.missingApps.length) {
      issues.push({
        field: setting.id,
        code: "dependency",
        message: `${setting.label} cannot be enabled: ${[...evaluation.missingFeatures, ...evaluation.missingApps].join(", ")} required.`,
      });
    }
    if (evaluation.conflicts.length) {
      issues.push({
        field: setting.id,
        code: "conflict",
        message: `${setting.label} conflicts with ${evaluation.conflicts.join(", ")}.`,
      });
    }
  }
  return issues;
}
