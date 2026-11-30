import { describe, expect, it } from "vitest";
import { settingsFieldsById } from "./metadata";
import { collectSettingIssues, evaluateSetting, type SettingEvaluationContext } from "./dependencies";
import type { SettingValue } from "./contracts";

const context: SettingEvaluationContext = {
  companyId: "company-1",
  userId: "user-demo",
  role: "Workspace member",
  enabledApps: ["contacts", "sales", "purchase", "inventory", "accounting"],
};

function setting(id: string) {
  const definition = settingsFieldsById.get(id);
  if (!definition) throw new Error(`Missing setting ${id}`);
  return definition;
}

function evaluate(id: string, values: Record<string, SettingValue>) {
  return evaluateSetting(setting(id), values, context);
}

describe("settings dependency engine", () => {
  it("reveals conditional fields only when their prerequisite is enabled", () => {
    expect(evaluate("sales.discounts.defaultPercent", { "sales.discounts.enabled": false }).visible).toBe(false);
    expect(evaluate("sales.discounts.defaultPercent", { "sales.discounts.enabled": true }).visible).toBe(true);
    expect(evaluate("sales.approvals.threshold", { "sales.approvals.enabled": false }).editable).toBe(false);
    expect(evaluate("sales.approvals.threshold", { "sales.approvals.enabled": true }).editable).toBe(true);
  });

  it("reports missing feature and application prerequisites", () => {
    const missingFeature = evaluate("inventory.tracking.expiration", { "inventory.tracking.batches": false });
    expect(missingFeature.missingFeatures).toContain("Batch and lot tracking");
    const appDependent = {
      ...setting("inventory.tracking.batches"),
      requiresApps: [{ id: "inventory", label: "Inventory" }],
    };
    const missingApp = evaluateSetting(appDependent, {
      "inventory.tracking.batches": true,
    }, { ...context, enabledApps: [] });
    expect(missingApp.missingApps).toContain("Inventory");
  });

  it("detects conflicts and required-when rules without executing metadata", () => {
    expect(evaluate("inventory.reservations.automatic", { "inventory.reservations.manual": true }).conflicts).toContain("Manual reservations");
    expect(evaluate("general.organization.taxReference", { "general.organization.country": "PK" }).required).toBe(true);
    expect(evaluate("general.organization.taxReference", { "general.organization.country": "AE" }).required).toBe(false);
  });

  it("blocks enabling a prerequisite-dependent setting but not leaving it off", () => {
    const fields = [setting("inventory.tracking.expiration")];
    expect(collectSettingIssues(fields, { "inventory.tracking.expiration": false }, context)).toHaveLength(0);
    const issues = collectSettingIssues(fields, { "inventory.tracking.expiration": true }, context);
    expect(issues.some((issue) => issue.code === "dependency")).toBe(true);
  });
});
