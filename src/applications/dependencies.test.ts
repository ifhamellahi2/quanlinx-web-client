import { describe, expect, it } from "vitest";
import { applicationCatalog } from "./catalog";
import { detectCircularDependencies, resolveDependencyReport } from "./dependencies";
import type { ApplicationMetadata } from "./contracts";

function withDependency(id: string, dependency: string, type: "required" | "optional" = "required"): ApplicationMetadata[] {
  return applicationCatalog.map((application) => application.id === id
    ? { ...application, dependencies: [{ id: dependency, type }] }
    : application);
}

describe("application dependency resolution", () => {
  it("reports required, optional, installed, missing and incompatible dependencies", () => {
    const report = resolveDependencyReport("crm", "company-1");
    expect(report.required.map((item) => item.id)).toContain("contacts");
    expect(report.optional.map((item) => item.id)).toContain("sales");
    expect(report.required.find((item) => item.id === "contacts")?.installed).toBe(true);
    expect(report.required.find((item) => item.id === "contacts")?.versionSatisfied).toBe(true);
  });

  it("flags missing required applications as add-ons", () => {
    const report = resolveDependencyReport("invoicing", "company-2");
    expect(report.missing.map((item) => item.id)).toContain("accounting");
    expect(report.addOns.map((item) => item.id)).toContain("accounting");
    expect(report.blocked).toBe(false);
  });

  it("reports incompatible and unavailable applications", () => {
    expect(resolveDependencyReport("fleet", "company-2").blocked).toBe(true);
    expect(resolveDependencyReport("quality-management", "company-2").blocked).toBe(true);
    expect(resolveDependencyReport("sales", "company-1").blocked).toBe(false);
  });

  it("detects circular dependencies", () => {
    const circular = withDependency("contacts", "sales");
    expect(detectCircularDependencies("sales", circular)).toEqual(["sales", "contacts", "sales"]);
    expect(detectCircularDependencies("sales", applicationCatalog)).toEqual([]);
  });

  it("identifies dependent applications that block removal", () => {
    const report = resolveDependencyReport("contacts", "company-1");
    expect(report.dependents.map((item) => item.id)).toContain("sales");
    expect(report.dependents.map((item) => item.id)).toContain("purchase");
  });

  it("reports conflicts with incompatible installed applications", () => {
    const report = resolveDependencyReport("payroll", "company-2");
    expect(report.conflicts.map((item) => item.id)).toContain("point-of-sale");
  });
});
