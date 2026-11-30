import type { Condition, ConditionOperator, FilterGroup, FilterRule } from "./contracts";

function normalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object") {
    const relation = value as Record<string, unknown>;
    if ("id" in relation) return normalize(relation.id);
  }
  return value;
}

function orderedCompare(value: unknown, expected: unknown): number | undefined {
  const left = normalize(value);
  const right = normalize(expected);
  if (typeof left === "number" && typeof right === "number") return left - right;
  if (typeof left === "string" && typeof right === "string") return left.localeCompare(right);
  return undefined;
}

function compare(value: unknown, rule: { operator: ConditionOperator; value?: unknown }): boolean {
  const actual = normalize(value);
  const expected = normalize(rule.value);
  switch (rule.operator) {
    case "eq": return actual === expected;
    case "neq": return actual !== expected;
    case "in": return Array.isArray(expected) && expected.includes(actual);
    case "not-in": return Array.isArray(expected) && !expected.includes(actual);
    case "contains":
      return typeof actual === "string" ? actual.toLocaleLowerCase().includes(String(expected).toLocaleLowerCase())
        : Array.isArray(actual) ? actual.includes(expected) : false;
    case "gt": return (orderedCompare(actual, expected) ?? 0) > 0;
    case "gte": return (orderedCompare(actual, expected) ?? -1) >= 0;
    case "lt": return (orderedCompare(actual, expected) ?? 0) < 0;
    case "lte": return (orderedCompare(actual, expected) ?? 1) <= 0;
    case "between": {
      if (!Array.isArray(expected) || expected.length !== 2) return false;
      const lower = orderedCompare(actual, expected[0]);
      const upper = orderedCompare(actual, expected[1]);
      return lower !== undefined && upper !== undefined && lower >= 0 && upper <= 0;
    }
    case "is-set": return value !== null && value !== undefined && value !== "";
  }
  return false;
}

export function evaluateCondition(
  condition: Condition | undefined,
  values: Record<string, unknown>,
  context: Record<string, unknown> = {},
): boolean {
  if (!condition) return true;
  if (condition.kind === "context") return compare(context[condition.key], condition);
  if (condition.kind === "field") return compare(values[condition.field], condition);
  return condition.operator === "and"
    ? condition.conditions.every((child) => evaluateCondition(child, values, context))
    : condition.conditions.some((child) => evaluateCondition(child, values, context));
}

/** Role/company/feature context passed to every structured condition in a form. */
export function evaluationContext(role?: string, companyId?: string, feature?: string) {
  return { role: role ?? "", companyId: companyId ?? "", feature: feature ?? "", locale: "en-PK", language: "en" };
}

function matchesRule(values: Record<string, unknown>, rule: FilterRule): boolean {
  return compare(values[rule.field], { operator: rule.operator, value: rule.value });
}

export function evaluateFilterGroup(group: FilterGroup | undefined, values: Record<string, unknown>): boolean {
  if (!group || !group.rules.length) return true;
  const results = group.rules.map((rule) => "rules" in rule
    ? evaluateFilterGroup(rule, values)
    : matchesRule(values, rule));
  return group.operator === "and" ? results.every(Boolean) : results.some(Boolean);
}
