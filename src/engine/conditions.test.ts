import { describe, expect, it } from "vitest";
import { evaluateCondition, evaluateFilterGroup, evaluationContext } from "./conditions";

describe("declarative conditions and filters", () => {
  const values = { amount: 1250, due: "2026-11-29", customer: { id: "partner-1", name: "Mehran Trading Demo" } };

  it("evaluates nested AND/OR conditions without executing expressions", () => {
    expect(evaluateCondition({
      kind: "group",
      operator: "and",
      conditions: [
        { kind: "field", field: "amount", operator: "gte", value: 1000 },
        { kind: "group", operator: "or", conditions: [
          { kind: "field", field: "customer", operator: "eq", value: "partner-1" },
          { kind: "field", field: "amount", operator: "lt", value: 1 },
        ] },
      ],
    }, values)).toBe(true);
  });

  it("supports inclusive numeric and ISO date ranges plus relational identifiers", () => {
    expect(evaluateFilterGroup({ operator: "and", rules: [
      { id: "amount", field: "amount", operator: "between", value: [1000, 1250] },
      { id: "due", field: "due", operator: "between", value: ["2026-11-01", "2026-11-30"] },
      { id: "customer", field: "customer", operator: "eq", value: "partner-1" },
    ] }, values)).toBe(true);
  });

  it("evaluates role, company and feature context without executable metadata", () => {
    const context = evaluationContext("Manager", "company-1", "studio");
    expect(evaluateCondition({ kind: "context", key: "role", operator: "eq", value: "Manager" }, values, context)).toBe(true);
    expect(evaluateCondition({ kind: "context", key: "companyId", operator: "in", value: ["company-1", "company-2"] }, values, context)).toBe(true);
    expect(evaluateCondition({
      kind: "group",
      operator: "and",
      conditions: [
        { kind: "field", field: "amount", operator: "gt", value: 1000 },
        { kind: "context", key: "feature", operator: "eq", value: "studio" },
      ],
    }, values, context)).toBe(true);
    expect(evaluateCondition({ kind: "context", key: "role", operator: "eq", value: "Manager" }, values)).toBe(false);
  });
});
