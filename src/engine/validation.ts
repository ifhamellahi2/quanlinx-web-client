import type { FieldDefinition, LineItemFieldDefinition, ValidationIssue } from "./contracts";

/** Structured field validation shared by forms and standalone widgets. */
export function validateFieldValue(field: FieldDefinition, value: unknown): string | undefined {
  const rules = field.validation;
  if (!rules || value === null || value === undefined || value === "") return undefined;
  const message = rules.message ?? `${field.label} is invalid.`;
  if (typeof value === "number") {
    if (rules.min !== undefined && value < rules.min) return message;
    if (rules.max !== undefined && value > rules.max) return message;
  }
  if (typeof value === "string") {
    if (rules.minLength !== undefined && value.length < rules.minLength) return message;
    if (rules.maxLength !== undefined && value.length > rules.maxLength) return message;
    if (rules.pattern) {
      try {
        if (!new RegExp(rules.pattern).test(value)) return message;
      } catch {
        return message;
      }
    }
  }
  return undefined;
}

export function validateLineItems(fields: LineItemFieldDefinition[], value: unknown, indexOffset = 1): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const lines = Array.isArray(value) ? value : [];
  for (const [index, line] of lines.entries()) {
    if (!line || typeof line !== "object") continue;
    for (const field of fields) {
      if (field.compute || field.readonly) continue;
      const cell = (line as Record<string, unknown>)[field.name];
      if (cell === undefined || cell === null || cell === "") {
        issues.push({ field: `${field.name}-${index + indexOffset}`, code: "required", message: `${field.label} is required on line ${index + indexOffset}.` });
      } else if (typeof cell === "number" && cell < 0) {
        issues.push({ field: `${field.name}-${index + indexOffset}`, code: "invalid", message: `${field.label} cannot be negative on line ${index + indexOffset}.` });
      }
    }
  }
  return issues;
}
