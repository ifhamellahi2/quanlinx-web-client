import { beforeEach, describe, expect, it, vi } from "vitest";
import { APPLICATION_ROLES } from "../applications/contracts";
import { resetApplicationState } from "../applications/state";
import { settingsProvider, resetSettingsState } from "./provider";
import { defaultSettingValues } from "./metadata";
import type { SettingsContextInput } from "./contracts";

const { admin, member } = APPLICATION_ROLES;
const memberInput: SettingsContextInput = { companyId: "company-1", userId: "user-demo", role: member };
const adminInput: SettingsContextInput = { companyId: "company-1", userId: "user-samira", role: admin };

beforeEach(() => {
  window.localStorage.clear();
  resetApplicationState();
  resetSettingsState();
});

describe("settings provider scopes and visibility", () => {
  it("hides uninstalled applications and restricts administrative categories", async () => {
    const categories = await settingsProvider.listCategories(memberInput);
    expect(categories.map((category) => category.id)).toContain("application.sales");
    expect(categories.map((category) => category.id)).not.toContain("application.crm");

    const restricted = await settingsProvider.getCategory("security", memberInput);
    expect(restricted?.restricted).toBe(true);
    expect(restricted?.sections).toHaveLength(0);

    const allowed = await settingsProvider.getCategory("security", adminInput);
    expect(allowed?.restricted).toBeFalsy();
    expect(allowed?.sections.length).toBeGreaterThan(0);
  });

  it("isolates company, user and application namespaces", async () => {
    const result = await settingsProvider.saveValues({
      "company.defaults.warehouse": "lahore",
      "user.profile.displayName": "Custom Demo User",
      "general.regional.timezone": "UTC",
      "sales.quotations.validityDays": 45,
    }, memberInput);
    expect(result.status).toBe("success");

    const own = await settingsProvider.getValues(memberInput);
    expect(own["company.defaults.warehouse"]).toBe("lahore");
    expect(own["user.profile.displayName"]).toBe("Custom Demo User");
    expect(own["general.regional.timezone"]).toBe("UTC");
    expect(own["sales.quotations.validityDays"]).toBe(45);

    const otherCompany = await settingsProvider.getValues({ ...memberInput, companyId: "company-2" });
    expect(otherCompany["company.defaults.warehouse"]).toBe("karachi");
    expect(otherCompany["general.regional.timezone"]).toBe("UTC");
    expect(otherCompany["sales.quotations.validityDays"]).toBe(30);

    const otherUser = await settingsProvider.getValues(adminInput);
    expect(otherUser["user.profile.displayName"]).toBe("Demo Workspace User");

    const manufacturingCompany = await settingsProvider.getValues({ ...memberInput, companyId: "company-3" });
    expect(manufacturingCompany["company.defaults.warehouse"]).toBe("karachi");
  });
});

describe("settings validation, dependencies and persistence", () => {
  it("reports required, invalid, dependency and conflict issues", async () => {
    const required = await settingsProvider.saveValues({ "general.organization.name": "" }, memberInput);
    expect(required.issues.some((issue) => issue.code === "required")).toBe(true);

    const invalid = await settingsProvider.saveValues({ "general.organization.email": "not-an-email" }, memberInput);
    expect(invalid.issues.some((issue) => issue.code === "invalid")).toBe(true);

    const dependency = await settingsProvider.saveValues({ "inventory.tracking.expiration": true }, memberInput);
    expect(dependency.issues.some((issue) => issue.code === "dependency")).toBe(true);

    const conflict = await settingsProvider.saveValues({
      "inventory.reservations.automatic": true,
      "inventory.reservations.manual": true,
    }, memberInput);
    expect(conflict.issues.some((issue) => issue.code === "conflict")).toBe(true);

    const values = await settingsProvider.getValues(memberInput);
    expect(values["general.organization.name"]).toBe(defaultSettingValues()["general.organization.name"]);
  });

  it("enforces role permissions on protected settings", async () => {
    const result = await settingsProvider.saveValues({ "security.password.minLength": 8 }, memberInput);
    expect(result.status).toBe("failure");
    expect(result.issues.some((issue) => issue.code === "permission")).toBe(true);
  });

  it("supports simulated failure, retry and reset to defaults", async () => {
    const failed = await settingsProvider.saveValues({ "sales.discounts.enabled": true }, { ...memberInput, simulateFailure: true });
    expect(failed.status).toBe("failure");
    expect((await settingsProvider.getValues(memberInput))["sales.discounts.enabled"]).toBe(false);

    const saved = await settingsProvider.saveValues({ "sales.discounts.enabled": true }, memberInput);
    expect(saved.status).toBe("success");
    expect((await settingsProvider.getValues(memberInput))["sales.discounts.enabled"]).toBe(true);

    const reset = await settingsProvider.resetValues(["sales.discounts.enabled"], memberInput);
    expect(reset.status).toBe("success");
    expect((await settingsProvider.getValues(memberInput))["sales.discounts.enabled"]).toBe(false);
  });

  it("survives malformed and version-mismatched stored data", async () => {
    window.localStorage.setItem("quanlinx.settings.v1", "{not-json");
    vi.resetModules();
    const broken = await import("./state");
    expect(broken.readStoredSettingValues()).toEqual({});

    window.localStorage.setItem("quanlinx.settings.v1", JSON.stringify({ version: 99, values: { "x": true } }));
    vi.resetModules();
    const wrongVersion = await import("./state");
    expect(wrongVersion.readStoredSettingValues()).toEqual({});
  });
});
